import React, { createContext, useContext, useReducer, useMemo, useCallback, useEffect, useState } from 'react'
import { client } from '../apollo/client'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import { useTimeframe } from './Application'
import {
  getPercentChange,
  getBlockFromTimestamp,
  getBlocksFromTimestamps,
  get2DayPercentChange,
  getTimeframe
} from '../utils'
import historyCache from '../utils/historyCache'
import {
  GLOBAL_DATA,
  GLOBAL_TXNS,
  GLOBAL_CHART,
  GLOBAL_RECENT_DAY_DATA,
  GLOBAL_RECENT_TRANSACTIONS,
  ETH_PRICE,
  ALL_PAIRS,
  ALL_TOKENS,
  TOP_LPS_PER_PAIRS
} from '../apollo/queries'
import { queryWithCache } from '../utils/queryCache'
import weekOfYear from 'dayjs/plugin/weekOfYear'
import { useAllPairData } from './PairData'
const UPDATE = 'UPDATE'
const UPDATE_TXNS = 'UPDATE_TXNS'
const UPDATE_CHART = 'UPDATE_CHART'
const UPDATE_ETH_PRICE = 'UPDATE_ETH_PRICE'
const ETH_PRICE_KEY = 'ETH_PRICE_KEY'
const UPDATE_ALL_PAIRS_IN_UNISWAP = 'UPDAUPDATE_ALL_PAIRS_IN_UNISWAPTE_TOP_PAIRS'
const UPDATE_ALL_TOKENS_IN_UNISWAP = 'UPDATE_ALL_TOKENS_IN_UNISWAP'
const UPDATE_TOP_LPS = 'UPDATE_TOP_LPS'

// format dayjs with the libraries that we need
dayjs.extend(utc)
dayjs.extend(weekOfYear)

const TRANSACTIONS_PAGE_SIZE = 1000

const GlobalDataContext = createContext()

function useGlobalDataContext() {
  return useContext(GlobalDataContext)
}

function reducer(state, { type, payload }) {
  switch (type) {
    case UPDATE: {
      const { data } = payload
      return {
        ...state,
        globalData: data
      }
    }
    case UPDATE_TXNS: {
      const { transactions } = payload
      return {
        ...state,
        transactions
      }
    }
    case UPDATE_CHART: {
      const { daily, weekly } = payload
      return {
        ...state,
        chartData: {
          daily,
          weekly
        }
      }
    }
    case UPDATE_ETH_PRICE: {
      const { ethPrice, oneDayPrice, ethPriceChange } = payload
      return {
        [ETH_PRICE_KEY]: ethPrice,
        oneDayPrice,
        ethPriceChange
      }
    }

    case UPDATE_ALL_PAIRS_IN_UNISWAP: {
      const { allPairs } = payload
      return {
        ...state,
        allPairs
      }
    }

    case UPDATE_ALL_TOKENS_IN_UNISWAP: {
      const { allTokens } = payload
      return {
        ...state,
        allTokens
      }
    }

    case UPDATE_TOP_LPS: {
      const { topLps } = payload
      return {
        ...state,
        topLps
      }
    }
    default: {
      throw Error(`Unexpected action type in DataContext reducer: '${type}'.`)
    }
  }
}

export default function Provider({ children }) {
  const [state, dispatch] = useReducer(reducer, {})
  const update = useCallback(data => {
    dispatch({
      type: UPDATE,
      payload: {
        data
      }
    })
  }, [])

  const updateTransactions = useCallback(transactions => {
    dispatch({
      type: UPDATE_TXNS,
      payload: {
        transactions
      }
    })
  }, [])

  const updateChart = useCallback((daily, weekly) => {
    dispatch({
      type: UPDATE_CHART,
      payload: {
        daily,
        weekly
      }
    })
  }, [])

  const updateEthPrice = useCallback((ethPrice, oneDayPrice, ethPriceChange) => {
    dispatch({
      type: UPDATE_ETH_PRICE,
      payload: {
        ethPrice,
        oneDayPrice,
        ethPriceChange
      }
    })
  }, [])

  const updateAllPairsInUniswap = useCallback(allPairs => {
    dispatch({
      type: UPDATE_ALL_PAIRS_IN_UNISWAP,
      payload: {
        allPairs
      }
    })
  }, [])

  const updateAllTokensInUniswap = useCallback(allTokens => {
    dispatch({
      type: UPDATE_ALL_TOKENS_IN_UNISWAP,
      payload: {
        allTokens
      }
    })
  }, [])

  const updateTopLps = useCallback(topLps => {
    dispatch({
      type: UPDATE_TOP_LPS,
      payload: {
        topLps
      }
    })
  }, [])
  return (
    <GlobalDataContext.Provider
      value={useMemo(
        () => [
          state,
          {
            update,
            updateTransactions,
            updateChart,
            updateEthPrice,
            updateTopLps,
            updateAllPairsInUniswap,
            updateAllTokensInUniswap
          }
        ],
        [
          state,
          update,
          updateTransactions,
          updateTopLps,
          updateChart,
          updateEthPrice,
          updateAllPairsInUniswap,
          updateAllTokensInUniswap
        ]
      )}
    >
      {children}
    </GlobalDataContext.Provider>
  )
}

/**
 * Gets all the global data for the overview page.
 * Needs current eth price and the old eth price to get
 * 24 hour USD changes.
 * @param {*} ethPrice
 * @param {*} oldEthPrice
 */
async function getGlobalData(ethPrice, oldEthPrice) {
  // data for each day , historic data used for % changes
  let data
  let out
  let oneDayData = {}
  let twoDayData = {}
  let oneDayHistoryAvailable = false
  let twoDayHistoryAvailable = false

  try {
    // get timestamps for the days
    const utcCurrentTime = dayjs.utc()
    const utcOneDayBack = utcCurrentTime.subtract(1, 'day').unix()
    const utcTwoDaysBack = utcCurrentTime.subtract(2, 'day').unix()
    const utcOneWeekBack = utcCurrentTime.subtract(1, 'week').unix()
    const utcTwoWeeksBack = utcCurrentTime.subtract(2, 'week').unix()

    // get the blocks needed for time travel queries
    const timestamps = [
      utcOneDayBack,
      utcTwoDaysBack,
      utcOneWeekBack,
      utcTwoWeeksBack
    ]
    const blocks = await getBlocksFromTimestamps(timestamps)
    const blockForTimestamp = timestamp =>
      blocks.find(block => Number(block.timestamp) === timestamp)?.number
    const oneDayBlock = blockForTimestamp(utcOneDayBack)
    const twoDayBlock = blockForTimestamp(utcTwoDaysBack)
    const oneWeekBlock = blockForTimestamp(utcOneWeekBack)
    const twoWeekBlock = blockForTimestamp(utcTwoWeeksBack)

    // fetch the global data
    let result = await queryWithCache(client, {
      query: GLOBAL_DATA(),
      fetchPolicy: 'cache-first'
    })
    
    data = result?.data?.uniswapFactories?.[0]
    // create a shallow copy to avoid mutating read-only objects returned by Apollo
    out = data ? { ...data } : data
    
    if (!data) {
      console.error('No factory data returned by the CheeseSwap subgraph')
      return undefined
    }

    // fetch the historical data - wrap in try-catch for block range errors
    try {
      if (oneDayBlock) {
        let oneDayResult = await queryWithCache(client, {
          query: GLOBAL_DATA(oneDayBlock),
          fetchPolicy: 'cache-first'
        })
        const historicalData = oneDayResult?.data?.uniswapFactories?.[0]
        if (historicalData) {
          oneDayData = historicalData
          oneDayHistoryAvailable = true
        } else {
          oneDayData = data
        }
      } else {
        console.log('One day block not available, using current data')
        oneDayData = data
      }
    } catch (e) {
      console.log('Unable to fetch one day data, using current data as fallback')
      oneDayData = data
    }

    try {
      if (twoDayBlock) {
        let twoDayResult = await queryWithCache(client, {
          query: GLOBAL_DATA(twoDayBlock),
          fetchPolicy: 'cache-first'
        })
        const historicalData = twoDayResult?.data?.uniswapFactories?.[0]
        if (historicalData) {
          twoDayData = historicalData
          twoDayHistoryAvailable = true
        } else {
          twoDayData = data
        }
      } else {
        console.log('Two day block not available, using current data')
        twoDayData = data
      }
    } catch (e) {
      console.log('Unable to fetch two day data, using current data as fallback')
      twoDayData = data
    }

    let oneWeekData = data
    try {
      if (oneWeekBlock) {
        let oneWeekResult = await queryWithCache(client, {
          query: GLOBAL_DATA(oneWeekBlock),
          fetchPolicy: 'cache-first'
        })
        oneWeekData = oneWeekResult?.data?.uniswapFactories?.[0] || data
      } else {
        console.log('One week block not available, using current data')
      }
    } catch (e) {
      console.log('Unable to fetch one week data, using current data as fallback')
    }

    let twoWeekData = data
    try {
      if (twoWeekBlock) {
        let twoWeekResult = await queryWithCache(client, {
          query: GLOBAL_DATA(twoWeekBlock),
          fetchPolicy: 'cache-first'
        })
        twoWeekData = twoWeekResult?.data?.uniswapFactories?.[0] || data
      } else {
        console.log('Two week block not available, using current data')
      }
    } catch (e) {
      console.log('Unable to fetch two week data, using current data as fallback')
    }

    if (data && oneDayData && twoDayData && twoWeekData) {
      let [oneDayVolumeUSD, volumeChangeUSD] = get2DayPercentChange(
        data.totalVolumeUSD,
        oneDayData.totalVolumeUSD ? oneDayData.totalVolumeUSD : 0,
        twoDayData.totalVolumeUSD ? twoDayData.totalVolumeUSD : 0
      )

      const [oneWeekVolume, weeklyVolumeChange] = get2DayPercentChange(
        data.totalVolumeUSD,
        oneWeekData.totalVolumeUSD,
        twoWeekData.totalVolumeUSD
      )

      const [oneDayTxns, txnChange] = get2DayPercentChange(
        data.txCount,
        oneDayData.txCount ? oneDayData.txCount : 0,
        twoDayData.txCount ? twoDayData.txCount : 0
      )

      // format the total liquidity in USD on the copied object
      const currentEthPrice = Number(ethPrice) || 0
      const previousEthPrice = Number(oldEthPrice) || currentEthPrice
      const currentLiquidityUSD = Number(data.totalLiquidityETH) * currentEthPrice
      const previousLiquidityUSD = Number(oneDayData.totalLiquidityETH) * previousEthPrice
      out.totalLiquidityUSD = currentLiquidityUSD
      const liquidityChangeUSD = getPercentChange(
        currentLiquidityUSD,
        previousLiquidityUSD
      )
      let resolvedLiquidityChangeUSD = liquidityChangeUSD

      let resolvedOneDayVolumeUSD = oneDayVolumeUSD
      let resolvedVolumeChangeUSD = volumeChangeUSD
      let resolvedOneDayTxns = oneDayTxns
      let resolvedTxnChange = txnChange
      if (!oneDayHistoryAvailable || !twoDayHistoryAvailable) {
        try {
          const recentResult = await queryWithCache(client, {
            query: GLOBAL_RECENT_DAY_DATA,
            fetchPolicy: 'cache-first'
          })
          const recentDays = recentResult?.data?.uniswapDayDatas
          if (!Array.isArray(recentDays)) {
            throw new Error('Recent global day query returned no day data')
          }
          const todayStart = utcCurrentTime.startOf('day').unix()
          const today = recentDays.find(day => Number(day.date) >= todayStart)
          const previousDay = today ? recentDays.find(day => Number(day.date) < todayStart) : recentDays[0]
          const dayBeforePrevious = previousDay
            ? recentDays.find(day => Number(day.date) < Number(previousDay.date))
            : undefined
          const dailyVolume = today ? Number(today.dailyVolumeUSD) || 0 : 0
          const previousDayLiquidityUSD = Number(previousDay?.totalLiquidityUSD)
          const dailyTransactions =
            today && previousDay
              ? Math.max(0, Number(today.txCount) - Number(previousDay.txCount))
              : 0
          const previousDayTransactions =
            previousDay && dayBeforePrevious
              ? Math.max(0, Number(previousDay.txCount) - Number(dayBeforePrevious.txCount))
              : 0
          if (!oneDayHistoryAvailable) {
            resolvedOneDayVolumeUSD = dailyVolume
            resolvedOneDayTxns = dailyTransactions
            if (previousDayLiquidityUSD > 0) {
              resolvedLiquidityChangeUSD = getPercentChange(currentLiquidityUSD, previousDayLiquidityUSD)
            }
          }
          if (!oneDayHistoryAvailable || !twoDayHistoryAvailable) {
            resolvedVolumeChangeUSD = previousDay
              ? getPercentChange(dailyVolume, Number(previousDay.dailyVolumeUSD) || 0)
              : 0
            resolvedTxnChange = getPercentChange(dailyTransactions, previousDayTransactions)
          }
        } catch (error) {
          console.warn('Unable to load recent global day data', error)
        }
      }

      try {
        resolvedOneDayTxns = await getRecentTransactionCount()
      } catch (error) {
        console.warn('Unable to load exact 24-hour transaction count; using available history data', error)
      }

      // add relevant fields with the calculated amounts onto the copy
      out.oneDayVolumeUSD = resolvedOneDayVolumeUSD
      out.oneWeekVolume = oneWeekVolume
      out.weeklyVolumeChange = weeklyVolumeChange
      out.volumeChangeUSD = resolvedVolumeChangeUSD
      out.liquidityChangeUSD = resolvedLiquidityChangeUSD
      out.oneDayTxns = resolvedOneDayTxns
      out.txnChange = resolvedTxnChange
    }
  } catch (e) {
    console.error('Unable to fetch global analytics data', e)
  }

  // return the copied object with calculated fields if available
  return typeof out !== 'undefined' ? out : data
}

async function getRecentTransactionCount() {
  const timestamp = dayjs.utc().subtract(24, 'hours').unix()
  let skip = 0
  let transactionCount = 0

  while (true) {
    const result = await queryWithCache(client, {
      query: GLOBAL_RECENT_TRANSACTIONS,
      variables: { timestamp, skip },
      fetchPolicy: 'cache-first'
    })
    if (result?.errors?.length) {
      throw new Error(result.errors.map(error => error.message).join('; '))
    }

    const transactions = result?.data?.transactions
    if (!Array.isArray(transactions)) {
      throw new Error('Recent transaction query returned no transaction data')
    }

    transactionCount += transactions.length
    if (transactions.length < TRANSACTIONS_PAGE_SIZE) {
      return transactionCount
    }
    skip += transactions.length
  }
}

/**
 * Get historical data for volume and liquidity used in global charts
 * on main page
 * @param {*} oldestDateToFetch // start of window to fetch from
 */
const getChartData = async oldestDateToFetch => {
  let data = []
  let weeklyData = []
  const utcEndTime = dayjs.utc()
  let skip = 0
  let allFound = false

  try {
    while (!allFound) {
      const currentSkip = skip // Capture skip value for this iteration
      try {
        let result = await queryWithCache(client, {
          query: GLOBAL_CHART,
          variables: {
            startTime: oldestDateToFetch,
            skip: currentSkip
          },
          fetchPolicy: 'cache-first'
        })
        skip += 1000
        data = data.concat(result?.data?.uniswapDayDatas || [])
        if (!result?.data?.uniswapDayDatas || result.data.uniswapDayDatas.length < 30) {
          allFound = true
        }
        
        // Small delay between iterations
        if (!allFound) {
          await new Promise(resolve => setTimeout(resolve, 200))
        }
      } catch (e) {
        console.log('Error fetching chart data:', e)
        allFound = true
      }
    }

    if (data) {
      let dayIndexSet = new Set()
      let dayIndexArray = []
      const oneDay = 24 * 60 * 60

      // Check if data has items before processing
      if (data.length === 0) {
        console.log('No chart data available')
        return [[], []]
      }

      // for each day, parse the daily volume and format for chart array
      data.forEach((dayData, i) => {
        // add the day index to the set of days
        dayIndexSet.add((data[i].date / oneDay).toFixed(0))
        // Clone the object to avoid read-only errors from Apollo cache
        const clonedDayData = { ...dayData, dailyVolumeUSD: parseFloat(dayData.dailyVolumeUSD) }
        dayIndexArray.push(clonedDayData)
      })

      // fill in empty days ( there will be no day datas if no trades made that day )
      let timestamp = data[0].date ? data[0].date : oldestDateToFetch
      let latestLiquidityUSD = data[0].totalLiquidityUSD
      let latestDayDats = data[0].mostLiquidTokens
      let index = 1
      while (timestamp < utcEndTime.unix() - oneDay) {
        const nextDay = timestamp + oneDay
        let currentDayIndex = (nextDay / oneDay).toFixed(0)
        if (!dayIndexSet.has(currentDayIndex)) {
          data.push({
            date: nextDay,
            dailyVolumeUSD: 0,
            totalLiquidityUSD: latestLiquidityUSD,
            mostLiquidTokens: latestDayDats
          })
        } else {
          latestLiquidityUSD = dayIndexArray[index].totalLiquidityUSD
          latestDayDats = dayIndexArray[index].mostLiquidTokens
          index = index + 1
        }
        timestamp = nextDay
      }
    }

    // format weekly data for weekly sized chunks
    data = data.sort((a, b) => (parseInt(a.date) > parseInt(b.date) ? 1 : -1))
    let startIndexWeekly = -1
    let currentWeek = -1
    data.forEach((entry, i) => {
      const week = dayjs.utc(dayjs.unix(data[i].date)).week()
      if (week !== currentWeek) {
        currentWeek = week
        startIndexWeekly++
      }
      weeklyData[startIndexWeekly] = weeklyData[startIndexWeekly] || {}
      weeklyData[startIndexWeekly].date = data[i].date
      weeklyData[startIndexWeekly].weeklyVolumeUSD =
        (weeklyData[startIndexWeekly].weeklyVolumeUSD ?? 0) + data[i].dailyVolumeUSD
    })
  } catch (e) {
    console.log(e)
  }
  return [data, weeklyData]
}

/**
 * Get and format transactions for global page
 */
const getGlobalTransactions = async () => {
  let transactions = {}

  try {
    let result = await queryWithCache(client, {
      query: GLOBAL_TXNS,
      fetchPolicy: 'cache-first'
    })
    transactions.mints = []
    transactions.burns = []
    transactions.swaps = []
    result?.data?.transactions &&
      result.data.transactions.map(transaction => {
        if (transaction.mints.length > 0) {
          transaction.mints.map(mint => {
            return transactions.mints.push(mint)
          })
        }
        if (transaction.burns.length > 0) {
          transaction.burns.map(burn => {
            return transactions.burns.push(burn)
          })
        }
        if (transaction.swaps.length > 0) {
          transaction.swaps.map(swap => {
            return transactions.swaps.push(swap)
          })
        }
        return true
      })
  } catch (e) {
    console.log(e)
  }

  return transactions
}

/**
 * Gets the current price  of ETH, 24 hour price, and % change between them
 */
const getEthPrice = async () => {
  const utcCurrentTime = dayjs()
  const utcOneDayBack = utcCurrentTime
    .subtract(1, 'day')
    .startOf('minute')
    .unix()

  let ethPrice = 0
  let ethPriceOneDay = 0
  let priceChangeETH = 0

  try {
    let oneDayBlock = await getBlockFromTimestamp(utcOneDayBack)
    
    // Use rate limiter with retry logic
    let result = await queryWithCache(client, {
      query: ETH_PRICE(),
      fetchPolicy: 'cache-first'
    })
    
    // Small delay between the two ETH price queries
    await new Promise(resolve => setTimeout(resolve, 150))
    
    let resultOneDay = await queryWithCache(client, {
      query: ETH_PRICE(oneDayBlock),
      fetchPolicy: 'cache-first'
    })
    
    const currentPrice = result?.data?.bundles[0]?.ethPrice
    const oneDayBackPrice = resultOneDay?.data?.bundles[0]?.ethPrice
    priceChangeETH = getPercentChange(currentPrice, oneDayBackPrice)
    ethPrice = currentPrice
    ethPriceOneDay = oneDayBackPrice
  } catch (e) {
    console.log('Error fetching ETH price:', e)
  }

  return [ethPrice, ethPriceOneDay, priceChangeETH]
}

const PAIRS_TO_FETCH = 100
const TOKENS_TO_FETCH = 500

/**
 * Loop through every pair on uniswap, used for search
 */
async function getAllPairsOnUniswap() {
  try {
    let allFound = false
    let pairs = []
    let skipCount = 0
    while (!allFound) {
      let result = await queryWithCache(client, {
        query: ALL_PAIRS,
        variables: {
          skip: skipCount
        },
        fetchPolicy: 'cache-first'
      })
      skipCount = skipCount + PAIRS_TO_FETCH
      pairs = pairs.concat(result?.data?.pairs)
      if (result?.data?.pairs.length < PAIRS_TO_FETCH || pairs.length > PAIRS_TO_FETCH) {
        allFound = true
      }
    }
    return pairs
  } catch (e) {
    console.log(e)
  }
}

/**
 * Loop through every token on uniswap, used for search
 */
async function getAllTokensOnUniswap() {
  try {
    let allFound = false
    let skipCount = 0
    let tokens = []
    while (!allFound) {
      let result = await queryWithCache(client, {
        query: ALL_TOKENS,
        variables: {
          skip: skipCount
        },
        fetchPolicy: 'cache-first'
      })
      tokens = tokens.concat(result?.data?.tokens)
      if (result?.data?.tokens?.length < TOKENS_TO_FETCH || tokens.length > TOKENS_TO_FETCH) {
        allFound = true
      }
      skipCount = skipCount += TOKENS_TO_FETCH
    }
    return tokens
  } catch (e) {
    console.log(e)
  }
}

/**
 * Hook that fetches overview data, plus all tokens and pairs for search
 */
export function useGlobalData() {
  const [state, { update, updateAllPairsInUniswap, updateAllTokensInUniswap }] = useGlobalDataContext()
  const [ethPrice, oldEthPrice] = useEthPrice()

  const data = state?.globalData

  useEffect(() => {
    async function fetchData() {
      let globalData = await getGlobalData(ethPrice, oldEthPrice)
      globalData && update(globalData)

      let allPairs = await getAllPairsOnUniswap()
      updateAllPairsInUniswap(allPairs)

      let allTokens = await getAllTokensOnUniswap()
      updateAllTokensInUniswap(allTokens)
    }
    if (!data && ethPrice) {
      fetchData()
    }
  }, [ethPrice, oldEthPrice, update, data, updateAllPairsInUniswap, updateAllTokensInUniswap])

  return data || {}
}

export function useGlobalChartData() {
  const [state, { updateChart }] = useGlobalDataContext()
  const [oldestDateFetch, setOldestDateFetched] = useState()
  const [activeWindow] = useTimeframe()

  const chartDataDaily = state?.chartData?.daily
  const chartDataWeekly = state?.chartData?.weekly

  /**
   * Keep track of oldest date fetched. Used to
   * limit data fetched until its actually needed.
   * (dont fetch year long stuff unless year option selected)
   */
  useEffect(() => {
    // based on window, get starttime
    let startTime = getTimeframe(activeWindow)
    // proactively fetch full history by default (costly). If an active window
    // requires a more recent start, respect it by lowering the oldestDateFetched.
    if (!oldestDateFetch) {
      setOldestDateFetched(0)
    } else if (activeWindow && startTime < oldestDateFetch) {
      setOldestDateFetched(startTime)
    }
  }, [activeWindow, oldestDateFetch])

  /**
   * Fetch data if none fetched or older data is needed
   */
  useEffect(() => {
    async function fetchData() {
      // Small delay to stagger chart data fetch
      await new Promise(resolve => setTimeout(resolve, 200))
      // try to load cached chart data and show immediately to reduce cost
      try {
        const cached = historyCache.load('global_chart')
        if (cached && cached.daily && cached.weekly) {
          updateChart(cached.daily, cached.weekly)
        }
      } catch (e) {
        console.warn('Error loading cached global chart', e)
      }

      // historical fetch: proactively fetch as much history as possible (costly)
      let [newChartData, newWeeklyData] = await getChartData(oldestDateFetch ?? 0)
      if (newChartData) {
        updateChart(newChartData, newWeeklyData)
        try {
          historyCache.save('global_chart', { daily: newChartData, weekly: newWeeklyData })
        } catch (e) {
          console.warn('Failed to cache global chart data', e)
        }
      }
    }
    if (oldestDateFetch !== undefined && oldestDateFetch !== null && !(chartDataDaily && chartDataWeekly)) {
      fetchData()
    }
  }, [chartDataDaily, chartDataWeekly, oldestDateFetch, updateChart])

  return [chartDataDaily, chartDataWeekly]
}

export function useGlobalTransactions() {
  const [state, { updateTransactions }] = useGlobalDataContext()
  const transactions = state?.transactions
  useEffect(() => {
    async function fetchData() {
      if (!transactions) {
        let txns = await getGlobalTransactions()
        updateTransactions(txns)
      }
    }
    fetchData()
  }, [updateTransactions, transactions])
  return transactions
}

export function useEthPrice() {
  const [state, { updateEthPrice }] = useGlobalDataContext()
  const ethPrice = state?.[ETH_PRICE_KEY]
  const ethPriceOld = state?.['oneDayPrice']
  useEffect(() => {
    async function checkForEthPrice() {
      if (!ethPrice) {
        // Small delay to stagger requests on initial load
        await new Promise(resolve => setTimeout(resolve, 100))
        let [newPrice, oneDayPrice, priceChange] = await getEthPrice()
        updateEthPrice(newPrice, oneDayPrice, priceChange)
      }
    }
    checkForEthPrice()
  }, [ethPrice, updateEthPrice])

  return [ethPrice, ethPriceOld]
}

export function useAllPairsInUniswap() {
  const [state] = useGlobalDataContext()
  let allPairs = state?.allPairs

  return allPairs || []
}

export function useAllTokensInUniswap() {
  const [state] = useGlobalDataContext()
  let allTokens = state?.allTokens

  return allTokens || []
}

/**
 * Get the top liquidity positions based on USD size
 * @TODO Not a perfect lookup needs improvement
 */
export function useTopLps() {
  const [state, { updateTopLps }] = useGlobalDataContext()
  let topLps = state?.topLps

  const allPairs = useAllPairData()

  useEffect(() => {
    async function fetchData() {
      // get top 20 by reserves
      let topPairs = Object.keys(allPairs)
        ?.sort((a, b) => parseFloat(allPairs[a].reserveUSD > allPairs[b].reserveUSD ? -1 : 1))
        ?.slice(0, 99)
        .map(pair => pair)

      let topLpLists = await Promise.all(
        topPairs.map(async pair => {
          // for each one, fetch top LPs
            try {
            const { data: results } = await queryWithCache(client, {
              query: TOP_LPS_PER_PAIRS,
              variables: {
                pair: pair.toString()
              },
              fetchPolicy: 'cache-first'
            })
            if (results) {
              return results.liquidityPositions
            }
          } catch (e) {}
        })
      )

      // get the top lps from the results formatted
      const topLps = []
      topLpLists
        .filter(i => !!i) // check for ones not fetched correctly
        .map(list => {
          return list.map(entry => {
            const pairData = allPairs[entry.pair.id]
            return topLps.push({
              user: entry.user,
              pairName: pairData.token0.symbol + '-' + pairData.token1.symbol,
              pairAddress: entry.pair.id,
              token0: pairData.token0.id,
              token1: pairData.token1.id,
              usd:
                (parseFloat(entry.liquidityTokenBalance) / parseFloat(pairData.totalSupply)) *
                parseFloat(pairData.reserveUSD)
            })
          })
        })

      const sorted = topLps.sort((a, b) => (a.usd > b.usd ? -1 : 1))
      const shorter = sorted.splice(0, 100)
      updateTopLps(shorter)
    }

    if (!topLps && allPairs && Object.keys(allPairs).length > 0) {
      fetchData()
    }
  })

  return topLps
}
