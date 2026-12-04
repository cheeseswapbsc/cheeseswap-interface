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
import { KIWI_MASTER_CHEF_ABI } from './abi'
import {
  KIWI_FARM_BLOCKS_PER_YEAR,
  KIWI_FARM_CHAIN_ID,
  KIWI_FARM_MASTER_CHEF,
  KIWI_FARM_POOLS,
  KIWI_FARM_PRICE_PAIRS,
  KIWI_FARM_TOKEN_ADDRESSES,
  KiwiFarmTokenSymbol
} from './config'

const PAIR_INTERFACE = new Interface(pairAbi)
const ERC20_INTERFACE = new Interface(ERC20_ABI)
const TOKEN_ADDRESSES = Object.values(KIWI_FARM_TOKEN_ADDRESSES)
const POOL_INFO_INPUTS = KIWI_FARM_POOLS.map(({ pid }) => [pid])
const STABLE_TOKEN_ADDRESSES = new Set(
  [KIWI_FARM_TOKEN_ADDRESSES.BUSD, KIWI_FARM_TOKEN_ADDRESSES.USDT, KIWI_FARM_TOKEN_ADDRESSES.USDC].map((address) =>
    address.toLowerCase()
  )
)
const TOKEN_SYMBOLS = new Map(
  Object.entries(KIWI_FARM_TOKEN_ADDRESSES).map(([symbol, address]) => [address.toLowerCase(), symbol as KiwiFarmTokenSymbol])
)

interface PairMarket {
  token0: string
  token1: string
  reserve0: bigint
  reserve1: bigint
}

export interface KiwiFarmPool {
  pid: number
  pair: string
  tokenSymbols: KiwiFarmTokenSymbol[]
  stakeTokenAddress: string
  tvlUsd: number
  apr: number
  stakedBalance: bigint
  pendingRewards: bigint
  walletBalance: bigint
  allowance: bigint
}

function getTokenPrices(markets: PairMarket[], decimals: Map<string, number>): Map<string, number> {
  const prices = new Map<string, number>(Array.from(STABLE_TOKEN_ADDRESSES, (address) => [address, 1]))

  for (let pass = 0; pass < TOKEN_ADDRESSES.length; pass += 1) {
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

export function useKiwiFarmData() {
  const { account, chainId, library } = useActiveWeb3React()
  const isBsc = chainId === KIWI_FARM_CHAIN_ID

  const masterChef = useMemo<Contract | null>(() => {
    if (!isBsc || !library) return null
    return getContract(KIWI_FARM_MASTER_CHEF, KIWI_MASTER_CHEF_ABI, library)
  }, [isBsc, library])

  const farmPairAddresses = KIWI_FARM_POOLS.map(({ pair }) => pair)
  const pairReserves = useMultipleContractSingleData(
    isBsc ? KIWI_FARM_PRICE_PAIRS : [],
    PAIR_INTERFACE,
    'getReserves'
  )
  const pairToken0Addresses = useMultipleContractSingleData(
    isBsc ? KIWI_FARM_PRICE_PAIRS : [],
    PAIR_INTERFACE,
    'token0'
  )
  const pairToken1Addresses = useMultipleContractSingleData(
    isBsc ? KIWI_FARM_PRICE_PAIRS : [],
    PAIR_INTERFACE,
    'token1'
  )
  const lpSupplies = useMultipleContractSingleData(
    isBsc ? farmPairAddresses : [],
    ERC20_INTERFACE,
    'totalSupply'
  )
  const poolInfo = useSingleContractMultipleData(masterChef, 'poolInfo', isBsc ? POOL_INFO_INPUTS : [])
  const totalAllocPoint = useSingleCallResult(masterChef, 'totalAllocPoint')
  const kiwiPerBlock = useSingleCallResult(masterChef, 'kiwiPerBlock')

  const stakeTokenAddresses = KIWI_FARM_POOLS.map((pool, index) => {
    const poolToken = poolInfo[index]?.result?.[0]
    return poolToken?.toString() || pool.pair
  })
  const decimalsAddresses = Array.from(
    new Set([...TOKEN_ADDRESSES, ...stakeTokenAddresses.map((address) => address.toLowerCase())])
  )
  const decimalsResults = useMultipleContractSingleData(
    isBsc ? decimalsAddresses : [],
    ERC20_INTERFACE,
    'decimals'
  )
  const farmBalances = useMultipleContractSingleData(
    isBsc ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'balanceOf',
    [KIWI_FARM_MASTER_CHEF]
  )
  const walletBalances = useMultipleContractSingleData(
    isBsc && account ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? KIWI_FARM_MASTER_CHEF]
  )
  const allowances = useMultipleContractSingleData(
    isBsc && account ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'allowance',
    [account ?? KIWI_FARM_MASTER_CHEF, KIWI_FARM_MASTER_CHEF]
  )
  const userInfo = useSingleContractMultipleData(
    masterChef,
    'userInfo',
    isBsc && account ? KIWI_FARM_POOLS.map(({ pid }) => [pid, account]) : []
  )
  const pendingKiwi = useSingleContractMultipleData(
    masterChef,
    'pendingKiwi',
    isBsc && account ? KIWI_FARM_POOLS.map(({ pid }) => [pid, account]) : []
  )
  const kiwiWalletBalance = useMultipleContractSingleData(
    isBsc && account ? [KIWI_FARM_TOKEN_ADDRESSES.KIWI] : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? KIWI_FARM_MASTER_CHEF]
  )

  const farmDataLoading = isBsc && [
    ...pairReserves,
    ...pairToken0Addresses,
    ...pairToken1Addresses,
    ...lpSupplies,
    ...poolInfo,
    ...decimalsResults,
    ...farmBalances,
    totalAllocPoint,
    kiwiPerBlock,
    ...(account
      ? [...walletBalances, ...allowances, ...userInfo, ...pendingKiwi, ...kiwiWalletBalance]
      : [])
  ].some((entry) => entry.loading)

  const decimals = useMemo(() => {
    const result = new Map<string, number>()
    decimalsAddresses.forEach((address, index) => {
      const decimalValue = decimalsResults[index]?.result?.[0]
      if (decimalValue !== undefined) result.set(address.toLowerCase(), Number(decimalValue))
    })
    return result
  }, [decimalsAddresses, decimalsResults])

  const markets = useMemo<PairMarket[]>(() => {
    const result: PairMarket[] = []
    KIWI_FARM_PRICE_PAIRS.forEach((_, index) => {
      const reserve = pairReserves[index]?.result
      const token0 = pairToken0Addresses[index]?.result?.[0]
      const token1 = pairToken1Addresses[index]?.result?.[0]
      if (!reserve || !token0 || !token1) return
      result.push({
        token0: String(token0),
        token1: String(token1),
        reserve0: BigInt(reserve[0].toString()),
        reserve1: BigInt(reserve[1].toString())
      })
    })
    return result
  }, [pairReserves, pairToken0Addresses, pairToken1Addresses])

  const tokenPrices = useMemo(() => getTokenPrices(markets, decimals), [markets, decimals])
  const kiwiUsdPrice = tokenPrices.get(KIWI_FARM_TOKEN_ADDRESSES.KIWI.toLowerCase())

  const farms = useMemo<KiwiFarmPool[] | undefined>(() => {
    if (!isBsc || farmDataLoading || kiwiUsdPrice === undefined) return undefined

    const totalAllocation = BigInt(totalAllocPoint.result?.[0]?.toString() ?? '0')
    const rewardPerBlockResult = kiwiPerBlock.result?.[0]
    if (totalAllocation === 0n || rewardPerBlockResult === undefined) return undefined
    const rewardPerBlock = Number(formatUnits(rewardPerBlockResult, 18))
    if (!Number.isFinite(rewardPerBlock)) return undefined

    const farmsData: KiwiFarmPool[] = []
    for (let index = 0; index < KIWI_FARM_POOLS.length; index += 1) {
      const poolConfig = KIWI_FARM_POOLS[index]
      const info = poolInfo[index]?.result
      if (!info) return undefined

      const allocation = BigInt(info[1].toString())
      if (allocation === 0n) continue

      const stakeTokenAddress = stakeTokenAddresses[index].toLowerCase()
      const stakeTokenDecimals = decimals.get(stakeTokenAddress)
      const stakedBalance = farmBalances[index]?.result?.[0]
      const pairIndex = KIWI_FARM_PRICE_PAIRS.findIndex(
        (pair) => pair.toLowerCase() === poolConfig.pair.toLowerCase()
      )
      const reserve = pairReserves[pairIndex]?.result
      const token0 = pairToken0Addresses[pairIndex]?.result?.[0]?.toString().toLowerCase()
      const token1 = pairToken1Addresses[pairIndex]?.result?.[0]?.toString().toLowerCase()
      const totalSupply = lpSupplies[index]?.result?.[0]
      const totalSupplyNumber = totalSupply === undefined ? 0 : Number(totalSupply)
      const price0 = token0 ? tokenPrices.get(token0) : undefined
      const price1 = token1 ? tokenPrices.get(token1) : undefined
      const decimals0 = token0 ? decimals.get(token0) : undefined
      const decimals1 = token1 ? decimals.get(token1) : undefined
      const symbol0 = token0 ? TOKEN_SYMBOLS.get(token0) : undefined
      const symbol1 = token1 ? TOKEN_SYMBOLS.get(token1) : undefined

      if (
        stakeTokenDecimals === undefined ||
        stakedBalance === undefined ||
        !reserve ||
        !token0 ||
        !token1 ||
        price0 === undefined ||
        price1 === undefined ||
        decimals0 === undefined ||
        decimals1 === undefined ||
        !symbol0 ||
        !symbol1 ||
        totalSupplyNumber === 0
      ) {
        return undefined
      }

      const stakedShare = Number(stakedBalance) / totalSupplyNumber
      const value0 = Number(formatUnits(BigInt(reserve[0].toString()), decimals0)) * price0
      const value1 = Number(formatUnits(BigInt(reserve[1].toString()), decimals1)) * price1
      const tvlUsd = (value0 + value1) * stakedShare
      const annualRewardsUsd =
        (rewardPerBlock * Number(allocation) * KIWI_FARM_BLOCKS_PER_YEAR * kiwiUsdPrice) /
        Number(totalAllocation)
      const apr = tvlUsd > 0 ? (annualRewardsUsd / tvlUsd) * 100 : 0
      const userStake = account ? userInfo[index]?.result?.[0] : undefined
      const pendingReward = account ? pendingKiwi[index]?.result?.[0] : undefined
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
        tokenSymbols: [symbol0, symbol1],
        stakeTokenAddress,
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
    isBsc,
    kiwiPerBlock.result,
    kiwiUsdPrice,
    lpSupplies,
    pairReserves,
    pairToken0Addresses,
    pairToken1Addresses,
    pendingKiwi,
    poolInfo,
    stakeTokenAddresses,
    tokenPrices,
    totalAllocPoint.result,
    userInfo,
    walletBalances
  ])

  const farmTvlUsd = farms?.reduce((total, farm) => total + farm.tvlUsd, 0)
  const kiwiToCollect =
    isBsc && account && pendingKiwi.every((entry) => !entry.loading && entry.result?.[0] !== undefined)
      ? pendingKiwi.reduce((total, entry) => total + BigInt(entry.result?.[0]?.toString() ?? '0'), 0n)
      : undefined
  const kiwiBalance = isBsc && account && !kiwiWalletBalance[0]?.loading
    ? kiwiWalletBalance[0]?.result?.[0]
    : undefined

  return {
    kiwiUsdPrice,
    farmTvlUsd,
    kiwiToCollect,
    kiwiWalletBalance: kiwiBalance === undefined ? undefined : BigInt(kiwiBalance.toString()),
    farms,
    isBsc,
    farmDataLoading
  }
}
