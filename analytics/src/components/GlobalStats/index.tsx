import React from 'react'
import styled, { keyframes } from 'styled-components'
import { useGlobalData, useEthPrice } from '../../contexts/GlobalData'
import { formattedNum, localNumber } from '../../utils'
import { useCountUp } from '../../hooks'

const transactionCountFormatter = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 })

const Header = styled.div`
  width: 100%;
`

const fadeUp = keyframes`
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: translateY(0); }
`

const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;

  @media screen and (max-width: 1080px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`

const StatCard = styled.div`
  background: ${({ theme }) => theme.bg1};
  border: 1px solid ${({ theme }) => theme.bg3};
  border-radius: 16px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  min-width: 0;
  min-height: 100px;
  box-shadow: 0 8px 24px ${({ theme }) => theme.shadow1};
  transition: transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease;
  animation: ${fadeUp} 360ms ease both;

  &:hover {
    transform: translateY(-2px);
    border-color: ${({ theme }) => theme.primary1};
  }

  @media screen and (max-width: 520px) {
    padding: 12px;
    min-height: 88px;
  }
`

const Label = styled.div`
  font-size: 11px;
  color: ${({ theme }) => theme.text3};
  font-weight: 600;
  letter-spacing: 0.02em;
  margin-bottom: 7px;
`

const Value = styled.div`
  font-weight: 700;
  font-size: clamp(16px, 1.5vw, 22px);
  color: ${({ theme }) => theme.text1};
  line-height: 1.2;
  overflow-wrap: anywhere;
`

export default function GlobalStats() {
  const {
    oneDayVolumeUSD,
    oneDayTxns,
    pairCount,
    totalVolumeUSD,
    totalLiquidityUSD
  } = useGlobalData()
  const [ethPrice] = useEthPrice()

  const ethVal = ethPrice || 0
  const txnsVal = oneDayTxns || 0
  const pairsVal = pairCount || 0
  const dailyVolumeVal =
    oneDayVolumeUSD !== undefined && oneDayVolumeUSD !== null && Number.isFinite(Number(oneDayVolumeUSD))
      ? Number(oneDayVolumeUSD)
      : undefined
  const totalVolumeVal =
    totalVolumeUSD !== undefined && totalVolumeUSD !== null && Number.isFinite(Number(totalVolumeUSD))
      ? Number(totalVolumeUSD)
      : undefined
  const liquidityVal =
    totalLiquidityUSD !== undefined &&
    totalLiquidityUSD !== null &&
    Number.isFinite(Number(totalLiquidityUSD))
      ? Number(totalLiquidityUSD)
      : undefined
  const fees24Val = dailyVolumeVal === undefined ? undefined : dailyVolumeVal * 0.003
  const feesAllVal = totalVolumeVal === undefined ? undefined : totalVolumeVal * 0.003

  const animEth = useCountUp(ethVal, 800)
  const animTxns = useCountUp(txnsVal, 900)
  const animPairs = useCountUp(pairsVal, 900)
  const animFees24 = useCountUp(fees24Val ?? 0, 900)
  const animFeesAll = useCountUp(feesAllVal ?? 0, 900)

  return (
    <Header>
      <StatGrid>
        <StatCard>
          <Label>BNB Price</Label>
          <Value>{ethVal ? formattedNum(animEth, true) : '—'}</Value>
        </StatCard>

        <StatCard>
          <Label>Transactions (24H)</Label>
          <Value>{transactionCountFormatter.format(Math.round(animTxns))}</Value>
        </StatCard>

        <StatCard>
          <Label>Pairs</Label>
          <Value>{localNumber(Math.round(animPairs))}</Value>
        </StatCard>

        <StatCard>
          <Label>Trading Volume (24H)</Label>
          <Value>{dailyVolumeVal === undefined ? '—' : formattedNum(dailyVolumeVal, true)}</Value>
        </StatCard>

        <StatCard>
          <Label>Total Value Locked</Label>
          <Value>{liquidityVal === undefined ? '—' : formattedNum(liquidityVal, true)}</Value>
        </StatCard>

        <StatCard>
          <Label>Fees (24H)</Label>
          <Value>{fees24Val === undefined ? '—' : formattedNum(animFees24, true)}</Value>
        </StatCard>

        <StatCard>
          <Label>Fees (All)</Label>
          <Value>{feesAllVal === undefined ? '—' : formattedNum(animFeesAll, true)}</Value>
        </StatCard>

        <StatCard>
          <Label>Total Trading Volume</Label>
          <Value>{totalVolumeVal === undefined ? '—' : formattedNum(totalVolumeVal, true)}</Value>
        </StatCard>
      </StatGrid>
    </Header>
  )
}
