import React, { createContext, useContext, useReducer, useMemo, useCallback, useEffect, useState } from 'react'

import { client } from '../apollo/client'
import { queryWithCache } from '../utils/queryCache'
import {
  PAIR_CHART,
  FILTERED_TRANSACTIONS,
  PAIRS_CURRENT,
  PAIRS_BULK,
  PAIRS_HISTORICAL_BULK,
  PAIR_DAY_DATA_BULK,
  HOURLY_PAIR_RATES
} from '../apollo/queries'

import { useEthPrice } from './GlobalData'

import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'

import {
  getPercentChange,
  get2DayPercentChange,
  isAddress,
  getBlocksFromTimestamps,
  getTimestampsForChanges,
  splitQuery
} from '../utils'
import { timeframeOptions } from '../constants'
import { useLatestBlock } from './Application'

const UPDATE = 'UPDATE'
const UPDATE_PAIR_TXNS = 'UPDATE_PAIR_TXNS'
const UPDATE_CHART_DATA = 'UPDATE_CHART_DATA'
const UPDATE_TOP_PAIRS = 'UPDATE_TOP_PAIRS'
const UPDATE_HOURLY_DATA = 'UPDATE_HOURLY_DATA'

dayjs.extend(utc)

export function safeAccess(object, path) {
  return object
    ? path.reduce(
        (accumulator, currentValue) => (accumulator && accumulator[currentValue] ? accumulator[currentValue] : null),
        object
      )
    : null
}

const PairDataContext = createContext()

function usePairDataContext() {
  return useContext(PairDataContext)
}

function reducer(state, { type, payload }) {
  switch (type) {
    case UPDATE: {
      const { pairAddress, data } = payload
      return {
        ...state,
        [pairAddress]: {
          ...state?.[pairAddress],
          ...data
        }
      }
    }

    case UPDATE_TOP_PAIRS: {
      const { topPairs } = payload
      let added = {}
      topPairs.map(pair => {
        return (added[pair.id] = pair)
      })
      return {
        ...state,
        ...added
      }
    }

    case UPDATE_PAIR_TXNS: {
      const { address, transactions } = payload
      return {
        ...state,
        [address]: {
          ...(safeAccess(state, [address]) || {}),
          txns: transactions
        }
      }
    }
    case UPDATE_CHART_DATA: {
      const { address, chartData } = payload
      return {
        ...state,
        [address]: {
          ...(safeAccess(state, [address]) || {}),
          chartData
        }
      }
    }

    case UPDATE_HOURLY_DATA: {
      const { address, hourlyData, timeWindow } = payload
      return {
        ...state,
        [address]: {
          ...state?.[address],
          hourlyData: {
            ...state?.[address]?.hourlyData,
            [timeWindow]: hourlyData
          }
        }
      }
    }

    default: {
      throw Error(`Unexpected action type in DataContext reducer: '${type}'.`)
    }
  }
}

export default function Provider({ children }) {
  const [state, dispatch] = useReducer(reducer, {})

  // update pair specific data
  const update = useCallback((pairAddress, data) => {
    dispatch({
      type: UPDATE,
      payload: {
        pairAddress,
        data
      }
    })
  }, [])

  const updateTopPairs = useCallback(topPairs => {
    dispatch({
      type: UPDATE_TOP_PAIRS,
      payload: {
        topPairs
      }
    })
  }, [])

  const updatePairTxns = useCallback((address, transactions) => {
    dispatch({
      type: UPDATE_PAIR_TXNS,
      payload: { address, transactions }
    })
  }, [])

  const updateChartData = useCallback((address, chartData) => {
    dispatch({
      type: UPDATE_CHART_DATA,
      payload: { address, chartData }
    })
  }, [])

  const updateHourlyData = useCallback((address, hourlyData, timeWindow) => {
    dispatch({
      type: UPDATE_HOURLY_DATA,
      payload: { address, hourlyData, timeWindow }
    })
  }, [])

  return (
    <PairDataContext.Provider
      value={useMemo(() => [state, { update, updatePairTxns, updateChartData, updateTopPairs, updateHourlyData }], [
        state,
        update,
        updatePairTxns,
        updateChartData,
        updateTopPairs,
        updateHourlyData
      ])}
    >
      {children}
    </PairDataContext.Provider>
  )
}

async function getBulkPairData(pairList, ethPrice, currentPairs) {
  if (!pairList?.length || (currentPairs && currentPairs.length === 0)) {
    return []
  }

  const [t1, t2, tWeek] = getTimestampsForChanges()

  try {
    let pairs = currentPairs
    if (!Array.isArray(pairs)) {
      const current = await queryWithCache(client, {
        query: PAIRS_BULK,
        variables: {
          allPairs: pairList
        },
        fetchPolicy: 'cache-first'
      })
      pairs = current?.data?.pairs
    }

    if (!Array.isArray(pairs)) {
      throw new Error('Pair analytics query returned no pair data')
    }

    let blocks = []
    try {
      blocks = await getBlocksFromTimestamps([t1, t2, tWeek])
    } catch (error) {
      console.warn('Unable to load historical pair blocks; showing current pair data', error)
    }
    const blockForTimestamp = timestamp => blocks.find(block => Number(block.timestamp) === timestamp)?.number
    const b1 = blockForTimestamp(t1)
    const b2 = blockForTimestamp(t2)
    const bWeek = blockForTimestamp(tWeek)

    let [oneDayResult, twoDayResult, oneWeekResult] = await Promise.all(
      [b1, b2, bWeek].map(async block => {
        if (!block) {
          return { data: { pairs: [] } }
        }
        try {
          let result = await queryWithCache(client, {
            query: PAIRS_HISTORICAL_BULK(block, pairList),
            fetchPolicy: 'cache-first'
          })
          return result
        } catch (e) {
          console.warn('Error fetching historical pair data for block', block, e)
          return { data: { pairs: [] } }
        }
      })
    )

    let oneDayData = oneDayResult?.data?.pairs?.reduce((obj, cur, i) => {
      return { ...obj, [cur.id]: cur }
    }, {})

    let twoDayData = twoDayResult?.data?.pairs?.reduce((obj, cur, i) => {
      return { ...obj, [cur.id]: cur }
    }, {})

    let oneWeekData = oneWeekResult?.data?.pairs?.reduce((obj, cur, i) => {
      return { ...obj, [cur.id]: cur }
    }, {})

    const todayStart = dayjs.utc().startOf('day').unix()
    const weekStart = dayjs.utc().subtract(7, 'day').startOf('day').unix()
    let dailyVolumesByPair = {}
    let dailyVolumeDataAvailable = false
    if (
      pairs.some(pair => !oneDayData?.[pair.id] || !oneWeekData?.[pair.id])
    ) {
      try {
        const dailyResult = await queryWithCache(client, {
          query: PAIR_DAY_DATA_BULK(pairList, weekStart),
          fetchPolicy: 'cache-first'
        })
        const dailyData = dailyResult?.data?.pairDayDatas
        if (Array.isArray(dailyData)) {
          dailyVolumeDataAvailable = true
          dailyVolumesByPair = dailyData.reduce((byPair, item) => {
            const address = item.pairAddress.toLowerCase()
            byPair[address] = byPair[address] || []
            byPair[address].push(item)
            return byPair
          }, {})
        } else {
          throw new Error('Recent pair day query returned no day data')
        }
      } catch (error) {
        console.warn('Unable to fetch recent pair day data', error)
      }
    }

    return pairs.map(pair => {
      const createdAt = Number(pair.createdAtTimestamp)
      const oneDayHistory = oneDayData?.[pair.id] || (createdAt > t1 ? undefined : pair)
      const twoDayHistory = twoDayData?.[pair.id] || (createdAt > t2 ? undefined : pair)
      const oneWeekHistory = oneWeekData?.[pair.id] || (createdAt > tWeek ? undefined : pair)
      const parsed = parseData(pair, oneDayHistory, twoDayHistory, oneWeekHistory, Number(ethPrice) || 0, t1, tWeek)
      const dailyRows = dailyVolumesByPair[pair.id.toLowerCase()] || []
      if (!oneDayData?.[pair.id]) {
        parsed.oneDayVolumeUSD = dailyVolumeDataAvailable
          ? dailyRows
              .filter(item => Number(item.date) >= todayStart)
              .reduce((volume, item) => volume + Number(item.dailyVolumeUSD || 0), 0)
          : undefined
      }
      if (!oneWeekData?.[pair.id]) {
        parsed.oneWeekVolumeUSD = dailyVolumeDataAvailable
          ? dailyRows.reduce((volume, item) => volume + Number(item.dailyVolumeUSD || 0), 0)
          : undefined
      }
      return parsed
    })
  } catch (e) {
    console.error('Unable to fetch top pair analytics', e)
    return []
  }
}

function parseData(data, oneDayData, twoDayData, oneWeekData, ethPrice, oneDayTimestamp, oneWeekTimestamp) {
  // Clone the data object to avoid "Object is not extensible" errors from Apollo cache
  const pairData = { ...data }
  
  // get volume changes
  const [oneDayVolumeUSD, volumeChangeUSD] = get2DayPercentChange(
    pairData?.volumeUSD,
    oneDayData?.volumeUSD ? oneDayData.volumeUSD : 0,
    twoDayData?.volumeUSD ? twoDayData.volumeUSD : 0
  )
  const [oneDayVolumeUntracked, volumeChangeUntracked] = get2DayPercentChange(
    pairData?.untrackedVolumeUSD,
    oneDayData?.untrackedVolumeUSD ? parseFloat(oneDayData?.untrackedVolumeUSD) : 0,
    twoDayData?.untrackedVolumeUSD ? twoDayData?.untrackedVolumeUSD : 0
  )
  const oneWeekVolumeUSD = parseFloat(oneWeekData ? pairData?.volumeUSD - oneWeekData?.volumeUSD : pairData.volumeUSD)

  // set volume properties
  pairData.oneDayVolumeUSD = parseFloat(oneDayVolumeUSD)
  pairData.oneWeekVolumeUSD = oneWeekVolumeUSD
  pairData.volumeChangeUSD = volumeChangeUSD
  pairData.oneDayVolumeUntracked = oneDayVolumeUntracked
  pairData.volumeChangeUntracked = volumeChangeUntracked

  // set liquiditry properties
  pairData.trackedReserveUSD = pairData.trackedReserveETH * ethPrice
  pairData.liquidityChangeUSD = getPercentChange(pairData.reserveUSD, oneDayData?.reserveUSD)

  // format if pair hasnt existed for a day or a week
  if (!oneDayData && pairData && Number(pairData.createdAtTimestamp) > oneDayTimestamp) {
    pairData.oneDayVolumeUSD = parseFloat(pairData.volumeUSD)
  }
  if (!oneWeekData && pairData && Number(pairData.createdAtTimestamp) > oneWeekTimestamp) {
    pairData.oneWeekVolumeUSD = parseFloat(pairData.volumeUSD)
  }
  
  // Clone nested objects before modifying
  if (pairData?.token0?.id === '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c') {
    pairData.token0 = { ...pairData.token0, name: 'Ether (Wrapped)', symbol: 'ETH' }
  }
  if (pairData?.token1?.id === '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c') {
    pairData.token1 = { ...pairData.token1, name: 'Ether (Wrapped)', symbol: 'ETH' }
  }
  
  return pairData
}

const getPairTransactions = async pairAddress => {
  const transactions = {}

  try {
    let result = await queryWithCache(client, {
      query: FILTERED_TRANSACTIONS,
      variables: {
        allPairs: [pairAddress]
      },
      fetchPolicy: 'cache-first'
    })
    transactions.mints = result?.data?.mints || []
    transactions.burns = result?.data?.burns || []
    transactions.swaps = result?.data?.swaps || []
  } catch (e) {
    console.log(e)
  }

  return transactions
}

const getPairChartData = async pairAddress => {
  let data = []
  const utcEndTime = dayjs.utc()
  let utcStartTime = utcEndTime.subtract(1, 'year').startOf('minute')
  let startTime = utcStartTime.unix() - 1

  try {
    let allFound = false
    let skip = 0
    while (!allFound) {
      let result = await queryWithCache(client, {
        query: PAIR_CHART,
        variables: {
          pairAddress: pairAddress,
          skip
        },
        fetchPolicy: 'cache-first'
      })
      skip += 1000
      data = data.concat(result?.data?.pairDayDatas || [])
      if (!result?.data?.pairDayDatas || result.data.pairDayDatas.length < 1000) {
        allFound = true
      }
    }

    let dayIndexSet = new Set()
    let dayIndexArray = []
    const oneDay = 24 * 60 * 60
    data.forEach((dayData, i) => {
      // clone entries before mutating to avoid Apollo cache non-extensible objects
      const cloned = { ...data[i], dailyVolumeUSD: parseFloat(data[i].dailyVolumeUSD), reserveUSD: parseFloat(data[i].reserveUSD) }
      // add the day index to the set of days
      dayIndexSet.add((cloned.date / oneDay).toFixed(0))
      dayIndexArray.push(cloned)
    })

    if (data[0]) {
      // fill in empty days
      let timestamp = data[0].date ? data[0].date : startTime
      let latestLiquidityUSD = data[0].reserveUSD
      let index = 1
      while (timestamp < utcEndTime.unix() - oneDay) {
        const nextDay = timestamp + oneDay
        let currentDayIndex = (nextDay / oneDay).toFixed(0)
        if (!dayIndexSet.has(currentDayIndex)) {
          data.push({
            date: nextDay,
            dayString: nextDay,
            dailyVolumeUSD: 0,
            reserveUSD: latestLiquidityUSD
          })
        } else {
          latestLiquidityUSD = dayIndexArray[index].reserveUSD
          index = index + 1
        }
        timestamp = nextDay
      }
    }

    data = data.sort((a, b) => (parseInt(a.date) > parseInt(b.date) ? 1 : -1))
  } catch (e) {
    console.log(e)
  }

  return data
}

const getHourlyRateData = async (pairAddress, startTime, latestBlock) => {
  try {
    const utcEndTime = dayjs.utc()
    let time = startTime

    // create an array of hour start times until we reach current hour
    const timestamps = []
    while (time <= utcEndTime.unix() - 3600) {
      timestamps.push(time)
      time += 3600
    }

    // backout if invalid timestamp format
    if (timestamps.length === 0) {
      return []
    }

    // once you have all the timestamps, get the blocks for each timestamp in a bulk query
    let blocks

    blocks = await getBlocksFromTimestamps(timestamps, 100)

    // catch failing case
    if (!blocks || blocks?.length === 0) {
      return []
    }

    if (latestBlock) {
      blocks = blocks.filter(b => {
        return parseFloat(b.number) <= parseFloat(latestBlock)
      })
    }

    const result = await splitQuery(HOURLY_PAIR_RATES, client, [pairAddress], blocks, 100)

    // format token ETH price results
    let values = []
    for (var row in result) {
      let timestamp = row.split('t')[1]
      if (timestamp) {
        values.push({
          timestamp,
          rate0: parseFloat(result[row]?.token0Price),
          rate1: parseFloat(result[row]?.token1Price)
        })
      }
    }

    let formattedHistoryRate0 = []
    let formattedHistoryRate1 = []

    // for each hour, construct the open and close price
    for (let i = 0; i < values.length - 1; i++) {
      formattedHistoryRate0.push({
        timestamp: values[i].timestamp,
        open: parseFloat(values[i].rate0),
        close: parseFloat(values[i + 1].rate0)
      })
      formattedHistoryRate1.push({
        timestamp: values[i].timestamp,
        open: parseFloat(values[i].rate1),
        close: parseFloat(values[i + 1].rate1)
      })
    }

    return [formattedHistoryRate0, formattedHistoryRate1]
  } catch (e) {
    console.log(e)
    return [[], []]
  }
}

export function Updater() {
  const [, { updateTopPairs }] = usePairDataContext()
  const [ethPrice] = useEthPrice()
  useEffect(() => {
    async function getData() {
      const result = await queryWithCache(client, {
        query: PAIRS_CURRENT,
        fetchPolicy: 'cache-first'
      })

      const pairs = result?.data?.pairs
      if (!Array.isArray(pairs)) {
        throw new Error('Top pairs query returned no pair list')
      }

      const formattedPairs = pairs.slice(0, 20).map(pair => pair.id)
      let topPairs = await getBulkPairData(formattedPairs, ethPrice, pairs.slice(0, 20))
      updateTopPairs(topPairs || [])
    }
    getData().catch(error => console.error('Unable to load top pairs', error))
  }, [ethPrice, updateTopPairs])
  return null
}

export function useHourlyRateData(pairAddress, timeWindow) {
  const [state, { updateHourlyData }] = usePairDataContext()
  const chartData = state?.[pairAddress]?.hourlyData?.[timeWindow]
  const latestBlock = useLatestBlock()

  useEffect(() => {
    const currentTime = dayjs.utc()
    const windowSize = timeWindow === timeframeOptions.MONTH ? 'month' : 'week'
    const startTime =
      timeWindow === timeframeOptions.ALL_TIME
        ? 1589760000
        : currentTime
            .subtract(1, windowSize)
            .startOf('hour')
            .unix()

    async function fetch() {
      let data = await getHourlyRateData(pairAddress, startTime, latestBlock)
      updateHourlyData(pairAddress, data, timeWindow)
    }
    if (!chartData) {
      fetch()
    }
  }, [chartData, timeWindow, pairAddress, updateHourlyData, latestBlock])

  return chartData
}

/**
 * @todo
 * store these updates to reduce future redundant calls
 */
export function useDataForList(pairList) {
  const [state] = usePairDataContext()
  const [ethPrice] = useEthPrice()

  const [stale, setStale] = useState(false)
  const [fetched, setFetched] = useState([])

  // reset
  useEffect(() => {
    if (pairList) {
      setStale(false)
      setFetched()
    }
  }, [pairList])

  useEffect(() => {
    async function fetchNewPairData() {
      let newFetched = []
      let unfetched = []

      pairList.map(async pair => {
        let currentData = state?.[pair.id]
        if (!currentData) {
          unfetched.push(pair.id)
        } else {
          newFetched.push(currentData)
        }
      })

      let newPairData = await getBulkPairData(
        unfetched.map(pair => {
          return pair
        }),
        ethPrice
      )
      setFetched(newFetched.concat(newPairData))
    }
    if (ethPrice && pairList && pairList.length > 0 && !fetched && !stale) {
      setStale(true)
      fetchNewPairData()
    }
  }, [ethPrice, state, pairList, stale, fetched])

  let formattedFetch =
    fetched &&
    fetched.reduce((obj, cur) => {
      return { ...obj, [cur?.id]: cur }
    }, {})

  return formattedFetch
}

/**
 * Get all the current and 24hr changes for a pair
 */
export function usePairData(pairAddress) {
  const [state, { update }] = usePairDataContext()
  const [ethPrice] = useEthPrice()
  const pairData = state?.[pairAddress]

  useEffect(() => {
    async function fetchData() {
      if (!pairData && pairAddress) {
        let data = await getBulkPairData([pairAddress], ethPrice)
        data && update(pairAddress, data[0])
      }
    }
    if (!pairData && pairAddress && ethPrice && isAddress(pairAddress)) {
      fetchData()
    }
  }, [pairAddress, pairData, update, ethPrice])

  return pairData || {}
}

/**
 * Get most recent txns for a pair
 */
export function usePairTransactions(pairAddress) {
  const [state, { updatePairTxns }] = usePairDataContext()
  const pairTxns = state?.[pairAddress]?.txns
  useEffect(() => {
    async function checkForTxns() {
      if (!pairTxns) {
        let transactions = await getPairTransactions(pairAddress)
        updatePairTxns(pairAddress, transactions)
      }
    }
    checkForTxns()
  }, [pairTxns, pairAddress, updatePairTxns])
  return pairTxns
}

export function usePairChartData(pairAddress) {
  const [state, { updateChartData }] = usePairDataContext()
  const chartData = state?.[pairAddress]?.chartData

  useEffect(() => {
    async function checkForChartData() {
      if (!chartData) {
        let data = await getPairChartData(pairAddress)
        updateChartData(pairAddress, data)
      }
    }
    checkForChartData()
  }, [chartData, pairAddress, updateChartData])
  return chartData
}

export function useAllPairData() {
  const [state] = usePairDataContext()
  return state || {}
}
