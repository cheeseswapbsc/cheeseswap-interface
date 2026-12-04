import { useMemo } from 'react'
import { Contract, formatUnits, Interface } from 'ethers'
import { abi as pairAbi } from '@cheeseswapv2/core/build/ICheeseSwapPair.json'
import ERC20_ABI from '../../constants/abis/erc20.json'
import {
  useMultipleContractSingleData,
  useSingleCallResult,
  useSingleContractMultipleData
} from '../../state/multicall/hooks'
import { useActiveWeb3React } from '../../hooks'
import { getContract } from '../../utils'
import { HOTS_MASTER_CHEF_ABI } from './abi'
import {
  HOTS_FARM_BLOCKS_PER_YEAR,
  HOTS_FARM_CHAIN_ID,
  HOTS_FARM_MASTER_CHEF,
  HOTS_FARM_POOLS,
  HOTS_FARM_TOKEN_ADDRESSES
} from './config'

const PAIR_INTERFACE = new Interface(pairAbi)
const ERC20_INTERFACE = new Interface(ERC20_ABI)
const PRICE_TOKEN_ADDRESSES = Object.values(HOTS_FARM_TOKEN_ADDRESSES)
const POOL_INFO_INPUTS = HOTS_FARM_POOLS.map(({ pid }) => [pid])
const STABLE_TOKEN_ADDRESSES = new Set(
  [
    HOTS_FARM_TOKEN_ADDRESSES.BUSD,
    HOTS_FARM_TOKEN_ADDRESSES.USDT,
    HOTS_FARM_TOKEN_ADDRESSES.USDC,
    HOTS_FARM_TOKEN_ADDRESSES.DAI
  ].map((address) => address.toLowerCase())
)

interface PairMarket {
  token0: string
  token1: string
  reserve0: bigint
  reserve1: bigint
}

export interface HotsFarmPool {
  pid: number
  pair: string
  tokenAddresses: [string, string]
  tokenDecimals: [number, number]
  tokenSymbols: [string, string]
  stakeTokenAddress: string
  tvlUsd?: number
  apr?: number
  stakedBalance: bigint
  pendingRewards: bigint
  walletBalance: bigint
  allowance: bigint
}

function getTokenPrices(markets: PairMarket[], decimals: Map<string, number>): Map<string, number> {
  const prices = new Map<string, number>(Array.from(STABLE_TOKEN_ADDRESSES, (address) => [address, 1]))

  for (let pass = 0; pass < PRICE_TOKEN_ADDRESSES.length; pass += 1) {
    let updated = false

    markets.forEach(({ token0, token1, reserve0, reserve1 }) => {
      const token0Address = token0.toLowerCase()
      const token1Address = token1.toLowerCase()
      const token0Decimals = decimals.get(token0Address)
      const token1Decimals = decimals.get(token1Address)
      if (token0Decimals === undefined || token1Decimals === undefined) return

      const amount0 = Number(formatUnits(reserve0, token0Decimals))
      const amount1 = Number(formatUnits(reserve1, token1Decimals))
      if (amount0 <= 0 || amount1 <= 0 || !Number.isFinite(amount0) || !Number.isFinite(amount1)) return

      const price0 = prices.get(token0Address)
      const price1 = prices.get(token1Address)

      if (price0 !== undefined && price1 === undefined) {
        prices.set(token1Address, (price0 * amount0) / amount1)
        updated = true
      } else if (price1 !== undefined && price0 === undefined) {
        prices.set(token0Address, (price1 * amount1) / amount0)
        updated = true
      }
    })

    if (!updated) break
  }

  return prices
}

export function useHotsFarmData() {
  const { account, chainId, library } = useActiveWeb3React()
  const isBsc = chainId === HOTS_FARM_CHAIN_ID

  const masterChef = useMemo<Contract | null>(() => {
    if (!isBsc || !library) return null
    return getContract(HOTS_FARM_MASTER_CHEF, HOTS_MASTER_CHEF_ABI, library)
  }, [isBsc, library])

  const pairAddresses = HOTS_FARM_POOLS.map(({ pair }) => pair)
  const reserves = useMultipleContractSingleData(isBsc ? pairAddresses : [], PAIR_INTERFACE, 'getReserves')
  const token0Addresses = useMultipleContractSingleData(isBsc ? pairAddresses : [], PAIR_INTERFACE, 'token0')
  const token1Addresses = useMultipleContractSingleData(isBsc ? pairAddresses : [], PAIR_INTERFACE, 'token1')
  const lpSupplies = useMultipleContractSingleData(isBsc ? pairAddresses : [], ERC20_INTERFACE, 'totalSupply')
  const poolInfo = useSingleContractMultipleData(masterChef, 'poolInfo', isBsc ? POOL_INFO_INPUTS : [])
  const totalAllocPoint = useSingleCallResult(masterChef, 'totalAllocPoint')
  const hotsPerBlock = useSingleCallResult(masterChef, 'hotsPerBlock')

  const actualTokenAddresses = useMemo(
    () =>
      Array.from(
        new Set(
          [...token0Addresses, ...token1Addresses]
            .flatMap((entry) => (entry.result?.[0] ? [String(entry.result[0]).toLowerCase()] : []))
        )
      ),
    [token0Addresses, token1Addresses]
  )
  const tokenDecimalsResults = useMultipleContractSingleData(
    isBsc ? actualTokenAddresses : [],
    ERC20_INTERFACE,
    'decimals'
  )
  const tokenSymbolResults = useMultipleContractSingleData(
    isBsc ? actualTokenAddresses : [],
    ERC20_INTERFACE,
    'symbol'
  )
  const tokenMetadataLoading = [...tokenDecimalsResults, ...tokenSymbolResults].some((entry) => entry.loading)
  const decimals = useMemo(() => {
    const result = new Map<string, number>()
    actualTokenAddresses.forEach((address, index) => {
      const decimalValue = tokenDecimalsResults[index]?.result?.[0]
      if (decimalValue !== undefined) result.set(address, Number(decimalValue))
    })
    return result
  }, [actualTokenAddresses, tokenDecimalsResults])
  const symbols = useMemo(() => {
    const result = new Map<string, string>()
    actualTokenAddresses.forEach((address, index) => {
      const symbol = tokenSymbolResults[index]?.result?.[0]
      if (symbol !== undefined) result.set(address, String(symbol))
    })
    return result
  }, [actualTokenAddresses, tokenSymbolResults])

  const stakeTokenAddresses = HOTS_FARM_POOLS.map((pool, index) => {
    const poolToken = poolInfo[index]?.result?.[0]
    return poolToken?.toString() || pool.pair
  })
  const farmBalances = useMultipleContractSingleData(
    isBsc ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'balanceOf',
    [HOTS_FARM_MASTER_CHEF]
  )
  const walletBalances = useMultipleContractSingleData(
    isBsc && account ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? HOTS_FARM_MASTER_CHEF]
  )
  const allowances = useMultipleContractSingleData(
    isBsc && account ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'allowance',
    [account ?? HOTS_FARM_MASTER_CHEF, HOTS_FARM_MASTER_CHEF]
  )
  const userInfo = useSingleContractMultipleData(
    masterChef,
    'userInfo',
    isBsc && account ? HOTS_FARM_POOLS.map(({ pid }) => [pid, account]) : []
  )
  const pendingHots = useSingleContractMultipleData(
    masterChef,
    'pendingHots',
    isBsc && account ? HOTS_FARM_POOLS.map(({ pid }) => [pid, account]) : []
  )
  const hotsWalletBalances = useMultipleContractSingleData(
    isBsc && account ? [HOTS_FARM_TOKEN_ADDRESSES.HOTS] : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? HOTS_FARM_MASTER_CHEF]
  )

  const farmDataLoading = isBsc && [
    ...reserves,
    ...token0Addresses,
    ...token1Addresses,
    ...lpSupplies,
    ...poolInfo,
    ...tokenDecimalsResults,
    ...farmBalances,
    totalAllocPoint,
    hotsPerBlock,
    ...(account
      ? [...walletBalances, ...allowances, ...userInfo, ...pendingHots, ...hotsWalletBalances]
      : [])
  ].some((entry) => entry.loading)

  const markets = useMemo<PairMarket[]>(() => {
    const result: PairMarket[] = []
    HOTS_FARM_POOLS.forEach((_, index) => {
      const reserve = reserves[index]?.result
      const token0 = token0Addresses[index]?.result?.[0]
      const token1 = token1Addresses[index]?.result?.[0]
      if (!reserve || !token0 || !token1) return
      result.push({
        token0: String(token0),
        token1: String(token1),
        reserve0: BigInt(reserve[0].toString()),
        reserve1: BigInt(reserve[1].toString())
      })
    })
    return result
  }, [reserves, token0Addresses, token1Addresses])

  const tokenPrices = useMemo(() => getTokenPrices(markets, decimals), [markets, decimals])
  const hotsUsdPrice = tokenPrices.get(HOTS_FARM_TOKEN_ADDRESSES.HOTS.toLowerCase())

  const farms = useMemo<HotsFarmPool[] | undefined>(() => {
    if (!isBsc || farmDataLoading) return undefined

    const totalAllocation = BigInt(totalAllocPoint.result?.[0]?.toString() ?? '0')
    const rewardPerBlockResult = hotsPerBlock.result?.[0]
    if (totalAllocation === 0n || rewardPerBlockResult === undefined) return undefined
    const rewardPerBlock = Number(formatUnits(rewardPerBlockResult, 18))
    if (!Number.isFinite(rewardPerBlock)) return undefined

    const farmsData: HotsFarmPool[] = []
    for (let index = 0; index < HOTS_FARM_POOLS.length; index += 1) {
      const poolConfig = HOTS_FARM_POOLS[index]
      const info = poolInfo[index]?.result
      if (!info) return undefined
      const allocation = BigInt(info[1].toString())
      if (allocation === 0n) continue

      const token0 = token0Addresses[index]?.result?.[0]?.toString().toLowerCase()
      const token1 = token1Addresses[index]?.result?.[0]?.toString().toLowerCase()
      const reserve = reserves[index]?.result
      const decimals0 = token0 ? decimals.get(token0) : undefined
      const decimals1 = token1 ? decimals.get(token1) : undefined
      const symbol0 = token0 ? symbols.get(token0) : undefined
      const symbol1 = token1 ? symbols.get(token1) : undefined
      const totalSupply = lpSupplies[index]?.result?.[0]
      const totalSupplyNumber = totalSupply === undefined ? 0 : Number(totalSupply)
      const stakedBalance = farmBalances[index]?.result?.[0]

      if (
        !token0 ||
        !token1 ||
        !reserve ||
        decimals0 === undefined ||
        decimals1 === undefined ||
        totalSupplyNumber === 0 ||
        stakedBalance === undefined
      ) {
        return undefined
      }

      const price0 = tokenPrices.get(token0)
      const price1 = tokenPrices.get(token1)
      let tvlUsd: number | undefined
      let apr: number | undefined
      if (price0 !== undefined && price1 !== undefined && hotsUsdPrice !== undefined) {
        const stakedShare = Number(stakedBalance) / totalSupplyNumber
        const value0 = Number(formatUnits(BigInt(reserve[0].toString()), decimals0)) * price0
        const value1 = Number(formatUnits(BigInt(reserve[1].toString()), decimals1)) * price1
        tvlUsd = (value0 + value1) * stakedShare
        if (tvlUsd > 0) {
          const annualRewardsUsd =
            (rewardPerBlock * Number(allocation) * HOTS_FARM_BLOCKS_PER_YEAR * hotsUsdPrice) /
            Number(totalAllocation)
          apr = (annualRewardsUsd / tvlUsd) * 100
        }
      }

      const userStake = account ? userInfo[index]?.result?.[0] : undefined
      const pendingReward = account ? pendingHots[index]?.result?.[0] : undefined
      const walletBalance = account ? walletBalances[index]?.result?.[0] : undefined
      const allowance = account ? allowances[index]?.result?.[0] : undefined
      if (
        account &&
        (userStake === undefined || pendingReward === undefined || walletBalance === undefined || allowance === undefined)
      ) {
        return undefined
      }

      farmsData.push({
        pid: poolConfig.pid,
        pair: poolConfig.pair,
        tokenAddresses: [token0, token1],
        tokenDecimals: [decimals0, decimals1],
        tokenSymbols: [
          symbol0 ?? poolConfig.fallbackSymbols[0],
          symbol1 ?? poolConfig.fallbackSymbols[1]
        ],
        stakeTokenAddress: stakeTokenAddresses[index].toLowerCase(),
        tvlUsd,
        apr,
        stakedBalance: BigInt(userStake?.toString() ?? '0'),
        pendingRewards: BigInt(pendingReward?.toString() ?? '0'),
        walletBalance: BigInt(walletBalance?.toString() ?? '0'),
        allowance: BigInt(allowance?.toString() ?? '0')
      })
    }

    return farmsData
  }, [
    account,
    allowances,
    decimals,
    farmBalances,
    farmDataLoading,
    hotsPerBlock.result,
    hotsUsdPrice,
    isBsc,
    lpSupplies,
    pendingHots,
    poolInfo,
    reserves,
    stakeTokenAddresses,
    symbols,
    token0Addresses,
    token1Addresses,
    tokenPrices,
    totalAllocPoint.result,
    userInfo,
    walletBalances
  ])

  const farmTvlUsd = farms?.reduce((total, farm) => total + (farm.tvlUsd ?? 0), 0)
  const unpricedFarmCount = farms?.filter((farm) => farm.tvlUsd === undefined).length ?? 0
  const hotsToCollect =
    isBsc && account && pendingHots.every((entry) => !entry.loading && entry.result?.[0] !== undefined)
      ? pendingHots.reduce((total, entry) => total + BigInt(entry.result?.[0]?.toString() ?? '0'), 0n)
      : undefined
  const hotsBalance =
    isBsc && account && !hotsWalletBalances[0]?.loading ? hotsWalletBalances[0]?.result?.[0] : undefined

  return {
    hotsUsdPrice,
    farmTvlUsd,
    unpricedFarmCount,
    hotsToCollect,
    hotsWalletBalance: hotsBalance === undefined ? undefined : BigInt(hotsBalance.toString()),
    farms,
    isBsc,
    farmDataLoading
  }
}
