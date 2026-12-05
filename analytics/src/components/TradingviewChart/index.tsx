import React from 'react'
import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc'
import { Bar } from 'react-chartjs-2'
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Tooltip
} from 'chart.js'
import { formattedNum } from '../../utils'
import styled, { useTheme } from 'styled-components'

dayjs.extend(utc)
ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip)

const Wrapper = styled.div`
  position: relative;
`

const Header = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;

  @media screen and (max-width: 520px) {
    flex-direction: column;
  }
`

const TitleBlock = styled.div``

const ValueBlock = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;
  font-weight: 700;
  font-size: 22px;
  white-space: nowrap;
`

const ChartWrapper = styled.div`
  box-sizing: border-box;
  position: relative;
  width: 100%;
  height: 280px;
  overflow: hidden;
  border: 1px solid ${({ theme }) => theme.bg3};
  border-radius: 12px;
  background: ${({ theme }) => theme.bg0};

  @media screen and (max-width: 520px) {
    height: 220px;
  }
`

type ChartDatum = {
  date: number
  [key: string]: number | string
}

type TradingViewChartProps = {
  data: ChartDatum[]
  base: number | string
  baseChange?: number | null
  field: string
  title: string
  defaultWindow?: number | 'full'
}

const TradingViewChart = ({ data, base, baseChange, field, title, defaultWindow = 30 }: TradingViewChartProps) => {
  const theme = useTheme()
  // parse and format input data
  const _rawFormatted = data.map(entry => {
    const value = parseFloat(String(entry[field]))
    return {
      // convert timestamp to browser local date (start of local day) so labels align to local calendar days
      time: dayjs.unix(entry.date).local().startOf('day').format('YYYY-MM-DD'),
      value: Number.isFinite(value) ? value : NaN
    }
  })

  let formattedData = _rawFormatted.filter(d => Number.isFinite(d.value))
  if ((!formattedData || formattedData.length === 0) && _rawFormatted.length > 0) {
    formattedData = _rawFormatted.map(d => ({ time: d.time, value: Number.isFinite(d.value) ? d.value : 0 }))
  }

  // Ensure today's local date is present in labels so the chart shows current day
  const localToday = dayjs().local().startOf('day').format('YYYY-MM-DD')
  const labelsSoFar = formattedData.map(d => d.time)
  const hasToday = labelsSoFar.length && labelsSoFar[labelsSoFar.length - 1] === localToday
  if (!hasToday) {
    // append a zero-valued entry for today so the category axis includes it
    formattedData = formattedData ? formattedData.slice() : []
    formattedData.push({ time: localToday, value: 0 })
  }

  const labels = formattedData.map(d => d.time)
  const values = formattedData.map(d => d.value)

  // Keep the full dataset and show the selected recent window by category index.
  const fullLabels = labels
  const fullValues = values
  const totalPoints = fullLabels.length
  const startIndex = defaultWindow === 'full' ? 0 : Math.max(0, totalPoints - defaultWindow)

  const textColor = theme.text1
  const positiveColor = theme.primary1 || '#31C36B'
  const negativeColor = theme.red1 || '#EF4444'
  const isPositiveTrend = values.map((value, index) => value >= (values[index - 1] ?? value))
  const barColors = isPositiveTrend.map(isPositive => (isPositive ? positiveColor : negativeColor))

  // Keep the full history available while showing only the selected recent window.
  const chartData = {
    labels: fullLabels,
    datasets: [
      {
        label: title || 'Data',
        data: fullValues,
        backgroundColor: barColors,
        hoverBackgroundColor: barColors,
        borderWidth: 0,
        borderRadius: 2,
        barPercentage: 0.92,
        categoryPercentage: 0.96,
        borderSkipped: false
      }
    ]
  }

  const options = {
    maintainAspectRatio: false,
    responsive: true,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: theme.bg1,
        titleColor: theme.text1,
        bodyColor: theme.text2,
        borderColor: theme.bg3,
        borderWidth: 1,
        padding: 12,
        displayColors: false,
        callbacks: {
          title: items => (items.length ? dayjs(items[0].label).format('MMM D, YYYY') : ''),
          label: context => `${title || 'Value'}: ${formattedNum(context.parsed.y ?? 0, true)}`
        }
      }
    },
    scales: {
      x: {
        ticks: {
          color: theme.text3,
          maxTicksLimit: 5,
          maxRotation: 0,
          padding: 8,
          callback: value => {
            const label = labels[Number(value)]
            return label ? dayjs(label).format('MMM D') : ''
          }
        },
        grid: { display: false },
        border: { display: false },
        min: startIndex,
        max: Math.max(0, totalPoints - 1)
      },
      y: {
        beginAtZero: true,
        ticks: {
          color: theme.text3,
          maxTicksLimit: 5,
          padding: 10,
          callback: value => formattedNum(Number(value), true)
        },
        grid: { color: theme.bg3, drawTicks: false },
        border: { display: false }
      }
    }
  }

  const displayValue = formattedNum(base ?? 0, true)
  const change = typeof baseChange === 'number' ? baseChange : 0
  const pctText = `${change > 0 ? '+' : ''}${change.toFixed(2)}%`
  const pctColor = change >= 0 ? theme.primary1 : theme.red1

  return (
    <Wrapper>
      <Header>
        <TitleBlock>
          <div style={{ fontSize: 13, color: theme.text3, fontWeight: 600 }}>{title}</div>
        </TitleBlock>
        <ValueBlock>
          <span style={{ color: textColor }}>{displayValue}</span>
          <span style={{ color: pctColor, fontSize: 13, fontWeight: 600 }}>{pctText}</span>
        </ValueBlock>
      </Header>
      <ChartWrapper>
        <Bar data={chartData} options={options} />
      </ChartWrapper>
    </Wrapper>
  )
}

export default TradingViewChart
