import React, { useMemo, useState } from 'react'
import styled from 'styled-components'
import { formatUnits } from 'ethers'
import { ChainId, Token } from '@cheeseswapv2/sdk'
import { useActiveWeb3React } from '../../hooks'
import CurrencyLogo from '../../components/CurrencyLogo'
import { HOTS_FARM_TOKEN_ADDRESSES } from './config'
import FarmCard from './FarmCard'
import { useHotsFarmData } from './useHotsFarmData'

const HOTS_TOKEN = new Token(ChainId.MAINNET, HOTS_FARM_TOKEN_ADDRESSES.HOTS, 18, 'HOTS')

const Page = styled.main`
  width: min(1120px, 100%);
  margin: 0 auto;
  padding: 20px 16px 48px;
  color: ${({ theme }) => theme.colors.text1};
`

const FarmOverview = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) repeat(4, minmax(110px, 0.66fr));
  align-items: center;
  gap: 14px;
  overflow: hidden;
  padding: clamp(22px, 4vw, 38px);
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 24px;
  background:
    radial-gradient(ellipse at 10% 0%, ${({ theme }) => theme.colors.primary6}, transparent 48%),
    ${({ theme }) => theme.colors.bg1};
  box-shadow: 0 16px 44px ${({ theme }) => theme.colors.shadow1};

  ${({ theme }) => theme.mediaWidth.upToMedium`
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 12px;
  `}

  ${({ theme }) => theme.mediaWidth.upToSmall`
    grid-template-columns: repeat(2, minmax(0, 1fr));
    padding: 22px 18px;
  `}
`

const FarmIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
  min-width: 0;

  ${({ theme }) => theme.mediaWidth.upToMedium`
    grid-column: span 2;
  `}

  ${({ theme }) => theme.mediaWidth.upToSmall`
    grid-column: 1 / -1;
    padding-bottom: 4px;
  `}
`

const FarmMark = styled.div`
  display: grid;
  place-items: center;
  flex: 0 0 72px;
  width: 72px;
  height: 72px;
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 20px;
  background: ${({ theme }) => theme.colors.bg2};
  box-shadow: inset 0 1px 0 ${({ theme }) => theme.colors.bg1};

  ${({ theme }) => theme.mediaWidth.upToSmall`
    flex-basis: 60px;
    width: 60px;
    height: 60px;
    border-radius: 17px;
  `}
`

const FarmCopy = styled.div`
  min-width: 0;

  h1 {
    margin: 0;
    font-size: clamp(1.55rem, 3.4vw, 2.15rem);
    font-weight: 800;
    line-height: 1.12;
    letter-spacing: -0.04em;
  }

  p {
    margin: 8px 0 0;
    color: ${({ theme }) => theme.colors.text2};
    font-size: 0.92rem;
    line-height: 1.5;
  }
`

const FarmTag = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 9px;
  color: ${({ theme }) => theme.colors.primaryText1};
  font-size: 0.68rem;
  font-weight: 800;
  letter-spacing: 0.11em;
  text-transform: uppercase;

  &::before {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: ${({ theme }) => theme.colors.primary1};
    content: '';
    box-shadow: 0 0 0 4px ${({ theme }) => theme.colors.primary6};
  }
`

const Metric = styled.div`
  min-width: 0;
  padding: 16px 12px;
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 16px;
  background: ${({ theme }) => theme.colors.bg1};

  span {
    display: block;
    margin-bottom: 8px;
    color: ${({ theme }) => theme.colors.text3};
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 0.07em;
    text-transform: uppercase;
  }

  strong {
    display: block;
    overflow: hidden;
    color: ${({ theme }) => theme.colors.text1};
    font-size: clamp(0.78rem, 1.3vw, 0.98rem);
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  ${({ theme }) => theme.mediaWidth.upToSmall`
    padding: 14px 12px;
  `}
`

const DataNote = styled.p`
  margin: 12px 4px 0;
  color: ${({ theme }) => theme.colors.text3};
  font-size: 0.76rem;
  line-height: 1.5;
`

const FarmSection = styled.section`
  margin-top: 40px;
`

const SectionHeading = styled.div`
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin: 0 2px 18px;

  h2 {
    margin: 0;
    font-size: clamp(1.3rem, 3vw, 1.65rem);
    font-weight: 800;
    letter-spacing: -0.035em;
  }

  p {
    margin: 5px 0 0;
    color: ${({ theme }) => theme.colors.text3};
    font-size: 0.82rem;
    line-height: 1.5;
  }

  @media (max-width: 560px) {
    align-items: flex-start;
    flex-direction: column;
  }
`

const FarmCount = styled.span`
  flex: 0 0 auto;
  padding: 6px 10px;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.bg2};
  color: ${({ theme }) => theme.colors.text2};
  font-size: 0.72rem;
  font-weight: 800;
`

const FarmFilters = styled.div`
  display: flex;
  gap: 6px;
  margin: 0 2px 16px;
`

const FilterButton = styled.button<{ $active: boolean }>`
  padding: 8px 13px;
  border: 1px solid ${({ $active, theme }) => ($active ? theme.colors.primary1 : theme.colors.bg3)};
  border-radius: 999px;
  background: ${({ $active, theme }) => ($active ? theme.colors.primary6 : theme.colors.bg1)};
  color: ${({ $active, theme }) => ($active ? theme.colors.primaryText1 : theme.colors.text2)};
  cursor: pointer;
  font-size: 0.76rem;
  font-weight: 800;
`

const FarmGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 300px), 1fr));
  align-items: stretch;
  gap: 16px;
`

const FarmMessage = styled.div`
  padding: 30px 22px;
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 18px;
  background: ${({ theme }) => theme.colors.bg1};
  color: ${({ theme }) => theme.colors.text2};
  font-size: 0.9rem;
  line-height: 1.5;
  text-align: center;
`

const formatPrice = (price?: number) => {
  if (!price || !Number.isFinite(price)) return '—'
  return `$${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: price < 0.01 ? 8 : 5
  }).format(price)}`
}

const formatTvl = (tvl?: number) => {
  if (tvl === undefined || !Number.isFinite(tvl)) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 2
  }).format(tvl)
}

const formatHotsAmount = (amount?: bigint) => {
  if (amount === undefined) return '—'
  return Number(formatUnits(amount, 18)).toLocaleString('en-US', { maximumFractionDigits: 4 })
}

export default function HotsFarm() {
  const { account } = useActiveWeb3React()
  const {
    hotsUsdPrice,
    farmTvlUsd,
    unpricedFarmCount,
    hotsToCollect,
    hotsWalletBalance,
    farms,
    isBsc,
    farmDataLoading
  } = useHotsFarmData()
  const [stakedOnly, setStakedOnly] = useState(false)

  const visibleFarms = useMemo(
    () => farms?.filter((farm) => !stakedOnly || farm.stakedBalance > 0n),
    [farms, stakedOnly]
  )

  return (
    <Page>
      <FarmOverview aria-label="HOTS Farm overview">
        <FarmIdentity>
          <FarmMark>
            <CurrencyLogo currency={HOTS_TOKEN} size="52px" />
          </FarmMark>
          <FarmCopy>
            <FarmTag>CheeseSwap Farms</FarmTag>
            <h1>HOTS Farm</h1>
            <p>Stake CheeseSwap LP tokens to earn HOTS rewards.</p>
          </FarmCopy>
        </FarmIdentity>
        <Metric>
          <span>HOTS price</span>
          <strong>{formatPrice(hotsUsdPrice)}</strong>
        </Metric>
        <Metric>
          <span>Farm TVL</span>
          <strong>{formatTvl(farmTvlUsd)}</strong>
        </Metric>
        <Metric>
          <span>HOTS to collect</span>
          <strong>{formatHotsAmount(hotsToCollect)}</strong>
        </Metric>
        <Metric>
          <span>HOTS on wallet</span>
          <strong>{formatHotsAmount(hotsWalletBalance)}</strong>
        </Metric>
      </FarmOverview>
      {unpricedFarmCount > 0 && (
        <DataNote>
          Farm TVL excludes {unpricedFarmCount} pool{unpricedFarmCount === 1 ? '' : 's'} whose tokens do not have a
          connected USD market in the available farm pairs.
        </DataNote>
      )}
      <FarmSection aria-label="HOTS farms">
        <SectionHeading>
          <div>
            <h2>Active farms</h2>
            <p>Stake CheeseSwap LP tokens to earn HOTS. Connect your CheeseSwap wallet to manage a position.</p>
          </div>
          {farms && (
            <FarmCount>
              {farms.length} {farms.length === 1 ? 'farm' : 'farms'}
            </FarmCount>
          )}
        </SectionHeading>
        {account && (
          <FarmFilters>
            <FilterButton type="button" $active={!stakedOnly} onClick={() => setStakedOnly(false)}>
              All farms
            </FilterButton>
            <FilterButton type="button" $active={stakedOnly} onClick={() => setStakedOnly(true)}>
              My farms
            </FilterButton>
          </FarmFilters>
        )}
        {!isBsc ? (
          <FarmMessage>Switch your wallet to BNB Chain to view and manage HOTS Farm positions.</FarmMessage>
        ) : farmDataLoading || farms === undefined ? (
          <FarmMessage>
            {farmDataLoading ? 'Loading live farm data…' : 'HOTS Farm data is currently unavailable.'}
          </FarmMessage>
        ) : visibleFarms?.length === 0 ? (
          <FarmMessage>
            {stakedOnly ? 'You do not have any active HOTS Farm positions.' : 'There are no active HOTS farms.'}
          </FarmMessage>
        ) : (
          <FarmGrid>
            {visibleFarms?.map((farm) => <FarmCard key={farm.pid} farm={farm} />)}
          </FarmGrid>
        )}
      </FarmSection>
    </Page>
  )
}
