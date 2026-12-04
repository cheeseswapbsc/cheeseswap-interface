import React, { useEffect, useCallback, useState } from 'react'
import { Route, useRouteMatch } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import BigNumber from 'bignumber.js'
import { useWallet } from '@binance-chain/bsc-use-wallet'
import { provider } from 'web3-core'
import styled from 'styled-components'
import { Image, Heading, Card, CardBody, Text } from '@mangofarm/uikit'
import { BLOCKS_PER_YEAR } from 'config'
import FlexLayout from 'components/layout/Flex'
import Page from 'components/layout/Page'
import { useFarms, usePriceBnbBusd, usePriceMangoBusd } from 'state/hooks'
import useRefresh from 'hooks/useRefresh'
import { fetchFarmUserDataAsync } from 'state/actions'
import { QuoteToken } from 'config/constants/types'
import useI18n from 'hooks/useI18n'
import useAllEarnings from 'hooks/useAllEarnings'
import useTokenBalance from 'hooks/useTokenBalance'
import { getMangoAddress } from 'utils/addressHelpers'
import { getBalanceNumber } from 'utils/formatBalance'
import FarmCard, { FarmWithStakedValue } from './components/FarmCard/FarmCard'
import FarmTabButtons from './components/FarmTabButtons'
import Divider from './components/Divider'
import MangoHarvestBalance from '../Home/components/MangoHarvestBalance'
import MangoWalletBalance from '../Home/components/MangoWalletBalance'

const FarmMetrics = styled(Card)`
  margin: 0 auto 40px;
  max-width: 800px;
`

const MetricsGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 24px;

  ${({ theme }) => theme.mediaQueries.sm} {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 40px;
  }
`

const MetricLabel = styled(Text)`
  color: ${({ theme }) => theme.colors.textSubtle};
  margin-bottom: 8px;
`

export interface FarmsProps {
  tokenMode?: boolean
}

const Farms: React.FC<FarmsProps> = (farmsProps) => {
  const { path } = useRouteMatch()
  const TranslateString = useI18n()
  const farmsLP = useFarms()
  const mangoPrice = usePriceMangoBusd()
  const bnbPrice = usePriceBnbBusd()
  const { account, ethereum }: { account: string; ethereum: provider } = useWallet()
  const { tokenMode } = farmsProps
  const allEarnings = useAllEarnings()
  const mangoToCollect = getBalanceNumber(
    allEarnings.reduce((total, earnings) => total.plus(new BigNumber(earnings)), new BigNumber(0)),
  )
  const mangoWalletBalance = getBalanceNumber(useTokenBalance(getMangoAddress()))

  const dispatch = useDispatch()
  const { fastRefresh } = useRefresh()
  useEffect(() => {
    if (account) {
      dispatch(fetchFarmUserDataAsync(account))
    }
  }, [account, dispatch, fastRefresh])

  const [stakedOnly, setStakedOnly] = useState(false)

  const activeFarms = farmsLP.filter((farm) => !!farm.isTokenOnly === !!tokenMode && farm.multiplier !== '0X')
  const inactiveFarms = farmsLP.filter((farm) => !!farm.isTokenOnly === !!tokenMode && farm.multiplier === '0X')

  const stakedOnlyFarms = activeFarms.filter(
    (farm) => farm.userData && new BigNumber(farm.userData.stakedBalance).isGreaterThan(0),
  )

  // /!\ This function will be removed soon
  // This function compute the APY for each farm and will be replaced when we have a reliable API
  // to retrieve assets prices against USD
  const farmsList = useCallback(
    (farmsToDisplay, removed: boolean) => {
  //    const mangoPriceVsBNB = new BigNumber(farmsLP.find((farm) => farm.pid === MANGO_POOL_PID)?.tokenPriceVsQuote || 0)
      const farmsToDisplayWithAPY: FarmWithStakedValue[] = farmsToDisplay.map((farm) => {
        if (!farm.tokenAmount || !farm.lpTotalInQuoteToken || !farm.lpTotalInQuoteToken) {
        return farm
        }
        const mangoRewardPerBlock = new BigNumber(farm.mangoPerBlock || 1)
          .times(new BigNumber(farm.poolWeight))
          .div(new BigNumber(10).pow(18))
        const mangoRewardPerYear = mangoRewardPerBlock.times(BLOCKS_PER_YEAR)

        let apy = mangoPrice.times(mangoRewardPerYear)

        let totalValue = new BigNumber(farm.lpTotalInQuoteToken || 0)

        if (farm.quoteTokenSymbol === QuoteToken.BNB) {
          totalValue = totalValue.times(bnbPrice)
        }

        if (totalValue.comparedTo(0) > 0) {
          apy = apy.div(totalValue)
        }

        return { ...farm, apy }
      })
      return farmsToDisplayWithAPY.map((farm) => (
        <FarmCard
          key={farm.pid}
          farm={farm}
          removed={removed}
          bnbPrice={bnbPrice}
          mangoPrice={mangoPrice}
          ethereum={ethereum}
          account={account}
        />
      ))
    },
    [bnbPrice, account, mangoPrice, ethereum],
  )

  return (
    <Page>
      <Heading as="h1" size="lg" color="primary" mb="50px" style={{ textAlign: 'center' }}>
        {tokenMode
          ? TranslateString(10002, 'Stake tokens to earn MANGO')
          : TranslateString(320, 'Stake LP tokens to earn MANGO')}
      </Heading>
      <FarmMetrics>
        <CardBody>
          <MetricsGrid>
            <div>
              <MetricLabel>MANGO to collect</MetricLabel>
              <MangoHarvestBalance earningsSum={mangoToCollect} />
            </div>
            <div>
              <MetricLabel>MANGO on wallet</MetricLabel>
              <MangoWalletBalance mangoBalance={mangoWalletBalance} />
            </div>
          </MetricsGrid>
        </CardBody>
      </FarmMetrics>
      <Heading as="h2" color="secondary" mb="50px" style={{ textAlign: 'center' }}>
        {TranslateString(10000, 'Deposit Fee will be used to Buyback MANGO Every Sunday')}
      </Heading>
      <FarmTabButtons stakedOnly={stakedOnly} setStakedOnly={setStakedOnly} />
      <div>
        <Divider />
        <FlexLayout>
          <Route exact path={`${path}`}>
            {stakedOnly ? farmsList(stakedOnlyFarms, false) : farmsList(activeFarms, false)}
          </Route>
          <Route exact path={`${path}/history`}>
            {farmsList(inactiveFarms, true)}
          </Route>
        </FlexLayout>
      </div>
      <Image src="/images/tree-bg.svg" alt="illustration" width={1352} height={587} responsive />
    </Page>
  )
}

export default Farms
