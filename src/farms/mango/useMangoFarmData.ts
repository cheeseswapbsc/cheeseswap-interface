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
import { MANGO_MASTER_CHEF_ABI } from './abi'
import {
  MANGO_FARM_BLOCKS_PER_YEAR,
  MANGO_FARM_CHAIN_ID,
  MANGO_FARM_MASTER_CHEF,
  MANGO_FARM_POOLS,
  MANGO_FARM_TOKEN_ADDRESSES,
  MangoFarmConfig,
  MangoFarmTokenSymbol
} from './config'

const PAIR_INTERFACE = new Interface(pairAbi)
const ERC20_INTERFACE = new Interface(ERC20_ABI)
const MASTER_CHEF_ABI = MANGO_MASTER_CHEF_ABI
const TOKEN_ADDRESSES = Object.values(MANGO_FARM_TOKEN_ADDRESSES)
const POOL_INFO_INPUTS = MANGO_FARM_POOLS.map(({ pid }) => [pid])
const STABLE_TOKEN_ADDRESSES = new Set(
  [MANGO_FARM_TOKEN_ADDRESSES.BUSD, MANGO_FARM_TOKEN_ADDRESSES.USDT].map((address) => address.toLowerCase())
)

interface PairMarket {
  token0: string
  token1: string
  reserve0: bigint
  reserve1: bigint
}

export interface MangoFarmPool {
  pid: number
  kind: MangoFarmConfig['kind']
  pair?: string
  tokenSymbols: MangoFarmTokenSymbol[]
  stakeTokenAddress: string
  tvlUsd: number
  apr: number
  depositFeeBps: number
  stakedBalance: bigint
  pendingRewards: bigint
  walletBalance: bigint
  allowance: bigint
}

function getTokenDecimals(address: string, decimals: Map<string, number>): number | undefined {
  return decimals.get(address.toLowerCase())
}

function getTokenPrices(
  markets: PairMarket[],
  decimals: Map<string, number>
): Map<string, number> {
  const prices = new Map<string, number>(
    Array.from(STABLE_TOKEN_ADDRESSES, (address) => [address, 1])
  )

  for (let pass = 0; pass < TOKEN_ADDRESSES.length; pass += 1) {
    let updated = false

    markets.forEach(({ token0, token1, reserve0, reserve1 }) => {
      const token0Address = token0.toLowerCase()
      const token1Address = token1.toLowerCase()
      const token0Decimals = getTokenDecimals(token0Address, decimals)
      const token1Decimals = getTokenDecimals(token1Address, decimals)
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

export function useMangoFarmData() {
  const { account, chainId, library } = useActiveWeb3React()
  const isBsc = chainId === MANGO_FARM_CHAIN_ID

  const masterChef = useMemo<Contract | null>(() => {
    if (!isBsc || !library) return null
    return getContract(MANGO_FARM_MASTER_CHEF, MASTER_CHEF_ABI, library)
  }, [isBsc, library])

  const pairConfigs = MANGO_FARM_POOLS.filter((pool) => pool.kind === 'lp')
  const pairAddresses = pairConfigs.map((pool) => (pool.kind === 'lp' ? pool.pair : undefined))
  const reserves = useMultipleContractSingleData(isBsc ? pairAddresses : [], PAIR_INTERFACE, 'getReserves')
  const token0Addresses = useMultipleContractSingleData(isBsc ? pairAddresses : [], PAIR_INTERFACE, 'token0')
  const token1Addresses = useMultipleContractSingleData(isBsc ? pairAddresses : [], PAIR_INTERFACE, 'token1')
  const lpSupplies = useMultipleContractSingleData(isBsc ? pairAddresses : [], ERC20_INTERFACE, 'totalSupply')
  const poolInfo = useSingleContractMultipleData(masterChef, 'poolInfo', isBsc ? POOL_INFO_INPUTS : [])
  const totalAllocPoint = useSingleCallResult(masterChef, 'totalAllocPoint')
  const mangoPerBlock = useSingleCallResult(masterChef, 'mangoPerBlock')

  const stakeTokenAddresses = MANGO_FARM_POOLS.map((pool, index) => {
    const poolToken = poolInfo[index]?.result?.[0]
    return poolToken?.toString() || (pool.kind === 'lp' ? pool.pair : MANGO_FARM_TOKEN_ADDRESSES[pool.token])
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
    [MANGO_FARM_MASTER_CHEF]
  )
  const walletBalances = useMultipleContractSingleData(
    isBsc && account ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? MANGO_FARM_MASTER_CHEF]
  )
  const allowances = useMultipleContractSingleData(
    isBsc && account ? stakeTokenAddresses : [],
    ERC20_INTERFACE,
    'allowance',
    [account ?? MANGO_FARM_MASTER_CHEF, MANGO_FARM_MASTER_CHEF]
  )
  const userInfo = useSingleContractMultipleData(
    masterChef,
    'userInfo',
    isBsc && account ? MANGO_FARM_POOLS.map(({ pid }) => [pid, account]) : []
  )
  const pendingMango = useSingleContractMultipleData(
    masterChef,
    'pendingMango',
    isBsc && account ? MANGO_FARM_POOLS.map(({ pid }) => [pid, account]) : []
  )
  const mangoWalletBalance = useMultipleContractSingleData(
    isBsc && account ? [MANGO_FARM_TOKEN_ADDRESSES.MANGO] : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? MANGO_FARM_MASTER_CHEF]
  )

  const farmDataLoading = isBsc && [
    ...reserves,
    ...token0Addresses,
    ...token1Addresses,
    ...lpSupplies,
    ...poolInfo,
    ...decimalsResults,
    ...farmBalances,
    totalAllocPoint,
    mangoPerBlock,
    ...(account ? [...walletBalances, ...allowances, ...userInfo, ...pendingMango, ...mangoWalletBalance] : [])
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
    pairConfigs.forEach((_, index) => {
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
  }, [pairConfigs, reserves, token0Addresses, token1Addresses])

  const tokenPrices = useMemo(() => getTokenPrices(markets, decimals), [markets, decimals])
  const mangoUsdPrice = tokenPrices.get(MANGO_FARM_TOKEN_ADDRESSES.MANGO.toLowerCase())

  const farms = useMemo<MangoFarmPool[] | undefined>(() => {
    if (!isBsc || farmDataLoading || mangoUsdPrice === undefined) return undefined

    const totalAllocation = BigInt(totalAllocPoint.result?.[0]?.toString() ?? '0')
    const rewardPerBlockResult = mangoPerBlock.result?.[0]
    if (totalAllocation === 0n || rewardPerBlockResult === undefined) return undefined
    const rewardPerBlock = Number(formatUnits(rewardPerBlockResult, 18))
    if (!Number.isFinite(rewardPerBlock)) return undefined

    const farmsData: MangoFarmPool[] = []
    for (let index = 0; index < MANGO_FARM_POOLS.length; index += 1) {
      const poolConfig = MANGO_FARM_POOLS[index]
      const info = poolInfo[index]?.result
      if (!info) return undefined

      const allocation = BigInt(info[1].toString())
      if (allocation === 0n) continue

      const stakeTokenAddress = stakeTokenAddresses[index].toLowerCase()
      const stakeTokenDecimals = getTokenDecimals(stakeTokenAddress, decimals)
      const stakedBalance = farmBalances[index]?.result?.[0]
      if (stakeTokenDecimals === undefined || stakedBalance === undefined) return undefined

      let tvlUsd: number
      let tokenSymbols: MangoFarmTokenSymbol[]
      if (poolConfig.kind === 'lp') {
        const pairIndex = pairConfigs.findIndex((pair) => pair.pid === poolConfig.pid)
        const reserve = reserves[pairIndex]?.result
        const token0 = token0Addresses[pairIndex]?.result?.[0]?.toString().toLowerCase()
        const token1 = token1Addresses[pairIndex]?.result?.[0]?.toString().toLowerCase()
        const totalSupply = lpSupplies[pairIndex]?.result?.[0]
        const totalSupplyNumber = totalSupply === undefined ? 0 : Number(totalSupply)
        const stakedNumber = Number(stakedBalance)
        const price0 = token0 ? tokenPrices.get(token0) : undefined
        const price1 = token1 ? tokenPrices.get(token1) : undefined
        const decimals0 = token0 ? getTokenDecimals(token0, decimals) : undefined
        const decimals1 = token1 ? getTokenDecimals(token1, decimals) : undefined

        if (
          !reserve ||
          !token0 ||
          !token1 ||
          price0 === undefined ||
          price1 === undefined ||
          decimals0 === undefined ||
          decimals1 === undefined ||
          totalSupplyNumber === 0
        ) {
          return undefined
        }

        const stakedShare = stakedNumber / totalSupplyNumber
        const value0 = Number(formatUnits(BigInt(reserve[0].toString()), decimals0)) * price0
        const value1 = Number(formatUnits(BigInt(reserve[1].toString()), decimals1)) * price1
        tvlUsd = (value0 + value1) * stakedShare
        tokenSymbols = poolConfig.tokens.slice() as MangoFarmTokenSymbol[]
      } else {
        const tokenAddress = MANGO_FARM_TOKEN_ADDRESSES[poolConfig.token].toLowerCase()
        const tokenPrice = tokenPrices.get(tokenAddress)
        if (tokenPrice === undefined) return undefined
        tvlUsd = Number(formatUnits(BigInt(stakedBalance.toString()), stakeTokenDecimals)) * tokenPrice
        tokenSymbols = [poolConfig.token]
      }

      const annualRewardsUsd =
        (rewardPerBlock * Number(allocation) * MANGO_FARM_BLOCKS_PER_YEAR * mangoUsdPrice) /
        Number(totalAllocation)
      const apr = tvlUsd > 0 ? (annualRewardsUsd / tvlUsd) * 100 : 0
      const userStake = account ? userInfo[index]?.result?.[0] : undefined
      const pendingReward = account ? pendingMango[index]?.result?.[0] : undefined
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
        kind: poolConfig.kind,
        pair: poolConfig.kind === 'lp' ? poolConfig.pair : undefined,
        tokenSymbols,
        stakeTokenAddress,
        tvlUsd,
        apr,
        depositFeeBps: Number(info[4]),
        stakedBalance: BigInt(userStake?.toString() ?? '0'),
        pendingRewards: BigInt(pendingReward?.toString() ?? '0'),
        walletBalance: BigInt(walletBalance?.toString() ?? '0'),
        allowance: BigInt(allowance?.toString() ?? '0')
      })
    }

    return farmsData
  }, [
    allowances,
    account,
    decimals,
    farmBalances,
    farmDataLoading,
    isBsc,
    lpSupplies,
    mangoUsdPrice,
    mangoPerBlock.result,
    pendingMango,
    poolInfo,
    pairConfigs,
    reserves,
    stakeTokenAddresses,
    token0Addresses,
    token1Addresses,
    tokenPrices,
    totalAllocPoint.result,
    userInfo,
    walletBalances
  ])

  const farmTvlUsd = farms?.reduce((total, farm) => total + farm.tvlUsd, 0)
  const mangoToCollect =
    isBsc && account && pendingMango.every((entry) => !entry.loading && entry.result?.[0] !== undefined)
      ? pendingMango.reduce((total, entry) => total + BigInt(entry.result?.[0]?.toString() ?? '0'), 0n)
      : undefined
  const mangoWallet =
    isBsc && account && !mangoWalletBalance[0]?.loading ? mangoWalletBalance[0]?.result?.[0] : undefined

  return {
    mangoUsdPrice,
    farmTvlUsd,
    mangoToCollect,
    mangoWalletBalance: mangoWallet === undefined ? undefined : BigInt(mangoWallet.toString()),
    farms,
    isBsc,
    farmDataLoading
  }
}
