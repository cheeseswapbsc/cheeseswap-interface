import { useMemo } from 'react'
import { Contract, Interface, formatUnits } from 'ethers'
import { abi as pairAbi } from '@cheeseswapv2/core/build/ICheeseSwapPair.json'
import ERC20_ABI from '../../constants/abis/erc20.json'
import masterChefAbi from '../../../farms/pizza/src/config/abi/masterchef.json'
import {
  useMultipleContractSingleData,
  useSingleCallResult,
  useSingleContractMultipleData
} from '../../state/multicall/hooks'
import { useActiveWeb3React } from '../../hooks'
import { getContract } from '../../utils'
import {
  PIZZA_FARM_CHAIN_ID,
  PIZZA_FARM_MASTER_CHEF,
  PIZZA_FARM_PAIRS,
  PIZZA_FARM_QUOTE_ADDRESSES,
  PIZZA_FARM_TOKEN_ADDRESSES,
  PizzaFarmQuoteSymbol,
  PizzaFarmTokenSymbol
} from './config'

const PAIR_INTERFACE = new Interface(pairAbi)
const ERC20_INTERFACE = new Interface(ERC20_ABI)
const MASTER_CHEF_ABI = masterChefAbi
const PAIR_ADDRESSES = PIZZA_FARM_PAIRS.map(({ pair }) => pair)
const POOL_INFO_INPUTS = PIZZA_FARM_PAIRS.map(({ pid }) => [pid])
const STABLE_QUOTES = new Set(['BUSD', 'USDT', 'USDC', 'DAI'])
const BLOCKS_PER_YEAR = 10_512_000

export interface PizzaFarmPool {
  pid: number
  pair: string
  token: PizzaFarmTokenSymbol
  quote: PizzaFarmQuoteSymbol
  tvlUsd: number
  apr: number
  stakedBalance: bigint
  pendingRewards: bigint
  walletBalance: bigint
  allowance: bigint
}

export function usePizzaFarmData() {
  const { account, chainId, library } = useActiveWeb3React()
  const isBsc = chainId === PIZZA_FARM_CHAIN_ID

  const masterChef = useMemo<Contract | null>(() => {
    if (!isBsc || !library) return null
    return getContract(PIZZA_FARM_MASTER_CHEF, MASTER_CHEF_ABI, library)
  }, [isBsc, library])

  const reserves = useMultipleContractSingleData(isBsc ? PAIR_ADDRESSES : [], PAIR_INTERFACE, 'getReserves')
  const token0Addresses = useMultipleContractSingleData(isBsc ? PAIR_ADDRESSES : [], PAIR_INTERFACE, 'token0')
  const supplies = useMultipleContractSingleData(isBsc ? PAIR_ADDRESSES : [], ERC20_INTERFACE, 'totalSupply')
  const farmBalances = useMultipleContractSingleData(
    isBsc ? PAIR_ADDRESSES : [],
    ERC20_INTERFACE,
    'balanceOf',
    [PIZZA_FARM_MASTER_CHEF]
  )
  const walletBalances = useMultipleContractSingleData(
    isBsc && account ? PAIR_ADDRESSES : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? PIZZA_FARM_MASTER_CHEF]
  )
  const pizzaWalletBalances = useMultipleContractSingleData(
    isBsc && account ? [PIZZA_FARM_TOKEN_ADDRESSES.PIZZA] : [],
    ERC20_INTERFACE,
    'balanceOf',
    [account ?? PIZZA_FARM_MASTER_CHEF]
  )
  const allowances = useMultipleContractSingleData(
    isBsc && account ? PAIR_ADDRESSES : [],
    ERC20_INTERFACE,
    'allowance',
    [account ?? PIZZA_FARM_MASTER_CHEF, PIZZA_FARM_MASTER_CHEF]
  )
  const poolInfo = useSingleContractMultipleData(masterChef, 'poolInfo', isBsc ? POOL_INFO_INPUTS : [])
  const userInfo = useSingleContractMultipleData(
    masterChef,
    'userInfo',
    isBsc && account ? PIZZA_FARM_PAIRS.map(({ pid }) => [pid, account]) : []
  )
  const pendingPizza = useSingleContractMultipleData(
    masterChef,
    'pendingPizza',
    isBsc && account ? PIZZA_FARM_PAIRS.map(({ pid }) => [pid, account]) : []
  )
  const totalAllocPoint = useSingleCallResult(masterChef, 'totalAllocPoint')
  const pizzaPerBlock = useSingleCallResult(masterChef, 'pizzaPerBlock')

  const getPairReserves = (pid: number) => {
    const index = PIZZA_FARM_PAIRS.findIndex((farm) => farm.pid === pid)
    const reserve = reserves[index]?.result
    const token0 = token0Addresses[index]?.result?.[0]
    if (index < 0 || !reserve || !token0) return undefined

    const quoteAddress = PIZZA_FARM_QUOTE_ADDRESSES[PIZZA_FARM_PAIRS[index].quote].toLowerCase()
    const quoteReserve = BigInt(token0.toLowerCase() === quoteAddress ? reserve[0] : reserve[1])
    const baseReserve = BigInt(token0.toLowerCase() === quoteAddress ? reserve[1] : reserve[0])
    const quoteAmount = Number(formatUnits(quoteReserve, 18))
    const baseAmount = Number(formatUnits(baseReserve, 18))
    if (quoteAmount <= 0 || baseAmount <= 0) return undefined
    return { quoteAmount, baseAmount }
  }

  const pizzaBnbReserves = getPairReserves(1)
  const bnbUsdtReserves = getPairReserves(6)
  const chsBnbReserves = getPairReserves(4)
  const bnbUsdPrice = bnbUsdtReserves ? bnbUsdtReserves.baseAmount / bnbUsdtReserves.quoteAmount : undefined
  const pizzaBnbPrice = pizzaBnbReserves ? pizzaBnbReserves.quoteAmount / pizzaBnbReserves.baseAmount : undefined
  const chsBnbPrice = chsBnbReserves ? chsBnbReserves.quoteAmount / chsBnbReserves.baseAmount : undefined
  const pizzaUsdPrice =
    bnbUsdPrice !== undefined && pizzaBnbPrice !== undefined ? bnbUsdPrice * pizzaBnbPrice : undefined
  const chsUsdPrice =
    bnbUsdPrice !== undefined && chsBnbPrice !== undefined ? bnbUsdPrice * chsBnbPrice : undefined

  const farmDataLoading = [
    ...reserves,
    ...token0Addresses,
    ...supplies,
    ...farmBalances,
    ...poolInfo,
    ...(account ? [...walletBalances, ...allowances, ...userInfo, ...pendingPizza] : []),
    ...(isBsc ? [totalAllocPoint, pizzaPerBlock] : [])
  ].some((entry) => entry.loading)

  const farms = useMemo<PizzaFarmPool[] | undefined>(() => {
    if (!isBsc || farmDataLoading || !pizzaUsdPrice || !bnbUsdPrice) return undefined

    const totalAllocation = BigInt(totalAllocPoint.result?.[0]?.toString() ?? '0')
    const rewardPerBlockResult = pizzaPerBlock.result?.[0]
    if (totalAllocation === 0n || rewardPerBlockResult === undefined) return undefined
    const rewardPerBlock = Number(formatUnits(rewardPerBlockResult, 18))

    const activeFarms: PizzaFarmPool[] = []

    for (let index = 0; index < PIZZA_FARM_PAIRS.length; index += 1) {
      const pool = poolInfo[index]?.result
      if (!pool) return undefined

      const allocation = BigInt(pool[1].toString())
      if (allocation === 0n) continue

      const reserve = reserves[index]?.result
      const token0 = token0Addresses[index]?.result?.[0]
      const totalSupply = supplies[index]?.result?.[0]
      const farmBalance = farmBalances[index]?.result?.[0]
      if (!reserve || !token0 || !totalSupply || !farmBalance) return undefined

      const farm = PIZZA_FARM_PAIRS[index]
      const quoteAddress = PIZZA_FARM_QUOTE_ADDRESSES[farm.quote].toLowerCase()
      const quoteReserve = BigInt(token0.toLowerCase() === quoteAddress ? reserve[0] : reserve[1])
      const lpSupply = BigInt(totalSupply)
      const lpStaked = BigInt(farmBalance)
      if (lpSupply === 0n) continue

      const quoteAmountStaked = Number(formatUnits((quoteReserve * lpStaked) / lpSupply, 18))
      const quotePriceUsd = STABLE_QUOTES.has(farm.quote)
        ? 1
        : farm.quote === 'BNB'
          ? bnbUsdPrice
          : farm.quote === 'PIZZA'
            ? pizzaUsdPrice
            : farm.quote === 'CHS'
              ? chsUsdPrice
              : undefined

      if (quotePriceUsd === undefined || !Number.isFinite(quoteAmountStaked)) return undefined

      const tvlUsd = quoteAmountStaked * 2 * quotePriceUsd
      const annualRewardsUsd =
        (rewardPerBlock * Number(allocation) * BLOCKS_PER_YEAR * pizzaUsdPrice) / Number(totalAllocation)
      const apr = tvlUsd > 0 ? (annualRewardsUsd / tvlUsd) * 100 : 0
      const userStake = account ? userInfo[index]?.result?.[0] : undefined
      const pendingReward = account ? pendingPizza[index]?.result?.[0] : undefined
      const walletBalance = account ? walletBalances[index]?.result?.[0] : undefined
      const allowance = account ? allowances[index]?.result?.[0] : undefined

      if (account && (userStake === undefined || pendingReward === undefined || walletBalance === undefined || allowance === undefined)) {
        return undefined
      }

      activeFarms.push({
        ...farm,
        tvlUsd,
        apr,
        stakedBalance: BigInt(userStake?.toString() ?? '0'),
        pendingRewards: BigInt(pendingReward?.toString() ?? '0'),
        walletBalance: BigInt(walletBalance?.toString() ?? '0'),
        allowance: BigInt(allowance?.toString() ?? '0')
      })
    }

    return activeFarms
  }, [
    account,
    allowances,
    bnbUsdPrice,
    chsUsdPrice,
    farmBalances,
    farmDataLoading,
    isBsc,
    pendingPizza,
    pizzaUsdPrice,
    poolInfo,
    reserves,
    supplies,
    pizzaPerBlock.result,
    token0Addresses,
    totalAllocPoint.result,
    userInfo,
    walletBalances
  ])

  const farmTvlUsd = farms?.reduce((total, farm) => total + farm.tvlUsd, 0)
  const pizzaToCollect =
    isBsc &&
    account &&
    pendingPizza.every((entry) => !entry.loading && entry.result?.[0] !== undefined)
      ? pendingPizza.reduce((total, entry) => total + BigInt(entry.result?.[0]?.toString() ?? '0'), 0n)
      : undefined
  const pizzaWalletBalance =
    isBsc && account && !pizzaWalletBalances[0]?.loading ? pizzaWalletBalances[0]?.result?.[0] : undefined

  return {
    pizzaUsdPrice,
    farmTvlUsd,
    pizzaToCollect,
    pizzaWalletBalance: pizzaWalletBalance === undefined ? undefined : BigInt(pizzaWalletBalance.toString()),
    farms,
    isBsc,
    farmDataLoading
  }
}
