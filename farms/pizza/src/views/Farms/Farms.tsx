import React, { useEffect, useCallback, useMemo } from 'react'
import { Route, useRouteMatch } from 'react-router-dom'
import { useDispatch } from 'react-redux'
import styled from 'styled-components'
import BigNumber from 'bignumber.js'
import { useWallet } from '@binance-chain/bsc-use-wallet'
import { provider } from 'web3-core'
import { Image } from '@pizzafinance/ui-sdk'
import { BLOCKS_PER_YEAR, PIZZA_PER_BLOCK, PIZZA_POOL_PID } from 'config'
import FlexLayout from 'components/layout/Flex'
import Page from 'components/layout/Page'
import { useFarms, usePriceBnbBusd, usePricePizzaBusd } from 'state/hooks'
import useRefresh from 'hooks/useRefresh'
import { fetchFarmUserDataAsync } from 'state/actions'
import { QuoteToken } from 'config/constants/types'
import useI18n from 'hooks/useI18n'
import FarmCard, { FarmWithStakedValue } from './components/FarmCard/FarmCard'
import FarmTabButtons from './components/FarmTabButtons'
import Divider from './components/Divider'
import FarmHeader from './components/FarmHeader'

const FarmNotice = styled.div`
  width: 100%;
  margin: 0 auto 28px;
  padding: 14px 18px;
  border: 1px solid ${({ theme }) => theme.colors.borderColor};
  border-left: 3px solid ${({ theme }) => theme.colors.primary};
  border-radius: 12px;
  background: ${({ theme }) => theme.colors.card.background};
  color: ${({ theme }) => theme.colors.textSubtle};
  font-size: 0.875rem;
  line-height: 1.55;
`

const Farms: React.FC = () => {
  const { path } = useRouteMatch()
  const TranslateString = useI18n()
  const farmsLP = useFarms()
  const pizzaPrice = usePricePizzaBusd()
  const bnbPrice = usePriceBnbBusd()
  const { account, ethereum }: { account: string; ethereum: provider } = useWallet()

  const dispatch = useDispatch()
  const { fastRefresh } = useRefresh()
  useEffect(() => {
    if (account) {
      dispatch(fetchFarmUserDataAsync(account))
    }
  }, [account, dispatch, fastRefresh])

  const activeFarms = farmsLP.filter((farm) => farm.pid !== 0 && farm.multiplier !== '0X')
  const inactiveFarms = farmsLP.filter((farm) => farm.pid !== 0 && farm.multiplier === '0X')
  const totalValueLockedUsd = useMemo(() => {
    const chsPriceInBnb = farmsLP.find(
      (farm) => farm.tokenSymbol === 'CHS' && farm.quoteTokenSymbol === QuoteToken.BNB,
    )?.tokenPriceVsQuote
    const chsPriceUsd = chsPriceInBnb ? new BigNumber(chsPriceInBnb).times(bnbPrice) : undefined
    const quoteTokenPriceUsd = (quoteToken: QuoteToken) => {
      switch (quoteToken) {
        case QuoteToken.BNB:
          return bnbPrice
        case QuoteToken.PIZZA:
          return pizzaPrice
        case QuoteToken.CHS:
          return chsPriceUsd
        case QuoteToken.BUSD:
        case QuoteToken.USDT:
        case QuoteToken.USDC:
        case QuoteToken.DAI:
          return new BigNumber(1)
        default:
          return undefined
      }
    }

    const farmValues = activeFarms.map((farm) => {
      const quotePrice = quoteTokenPriceUsd(farm.quoteTokenSymbol)
      if (
        !farm.lpTotalInQuoteToken ||
        !quotePrice ||
        !quotePrice.isFinite() ||
        quotePrice.isZero()
      ) {
        return undefined
      }
      return new BigNumber(farm.lpTotalInQuoteToken).times(quotePrice)
    })

    if (farmValues.length === 0 || farmValues.some((value) => value === undefined)) return undefined
    return farmValues
      .filter((value): value is BigNumber => value !== undefined)
      .reduce((total, value) => total.plus(value), new BigNumber(0))
  }, [activeFarms, bnbPrice, farmsLP, pizzaPrice])

  // /!\ This function will be removed soon
  // This function compute the APY for each farm and will be replaced when we have a reliable API
  // to retrieve assets prices against USD
  const farmsList = useCallback(
    (farmsToDisplay, removed: boolean) => {
      const pizzaPriceVsBNB = new BigNumber(farmsLP.find((farm) => farm.pid === PIZZA_POOL_PID)?.tokenPriceVsQuote || 0)
      const farmsToDisplayWithAPY: FarmWithStakedValue[] = farmsToDisplay.map((farm) => {
        if (!farm.tokenAmount || !farm.lpTotalInQuoteToken || !farm.lpTotalInQuoteToken) {
          return farm
        }
        const pizzaRewardPerBlock = PIZZA_PER_BLOCK.times(farm.poolWeight)
        const pizzaRewardPerYear = pizzaRewardPerBlock.times(BLOCKS_PER_YEAR)

        let apy = pizzaPriceVsBNB.times(pizzaRewardPerYear).div(farm.lpTotalInQuoteToken)

        if (farm.quoteTokenSymbol === QuoteToken.USDT || farm.quoteTokenSymbol === QuoteToken.USDC) {
          apy = pizzaPriceVsBNB.times(pizzaRewardPerYear).div(farm.lpTotalInQuoteToken).times(bnbPrice)
        } else if (farm.quoteTokenSymbol === QuoteToken.PIZZA) {
          apy = pizzaRewardPerYear.div(farm.lpTotalInQuoteToken)
        } else if (farm.dual) {
          const pizzaApy =
            farm && pizzaPriceVsBNB.times(pizzaRewardPerBlock).times(BLOCKS_PER_YEAR).div(farm.lpTotalInQuoteToken)
          const dualApy =
            farm.tokenPriceVsQuote &&
            new BigNumber(farm.tokenPriceVsQuote)
              .times(farm.dual.rewardPerBlock)
              .times(BLOCKS_PER_YEAR)
              .div(farm.lpTotalInQuoteToken)

          apy = pizzaApy && dualApy && pizzaApy.plus(dualApy)
        }

        return { ...farm, apy }
      })
      return farmsToDisplayWithAPY.map((farm) => (
        <FarmCard
          key={farm.pid}
          farm={farm}
          removed={removed}
          bnbPrice={bnbPrice}
          pizzaPrice={pizzaPrice}
          ethereum={ethereum}
          account={account}
        />
      ))
    },
    [bnbPrice, farmsLP, account, pizzaPrice, ethereum],
  )

  return (
    <Page>
      <FarmHeader pizzaPriceUsd={pizzaPrice} totalValueLockedUsd={totalValueLockedUsd} />
      <FarmNotice role="note">
        {TranslateString(
          999,
          'Farm prices and TVL are live estimates from on-chain data. APY is variable and may not be accurate.'
        )}
      </FarmNotice>
      <FarmTabButtons />
      <div>
        <Divider />
        <FlexLayout>
          <Route exact path={`${path}`}>
            {farmsList(activeFarms, false)}
          </Route>
          <Route exact path={`${path}/history`}>
            {farmsList(inactiveFarms, true)}
          </Route>
        </FlexLayout>
      </div>
      <Image src="/images/farm-bg.svg" alt="PizzaFinance illustration" width={1080} height={600} responsive />
    </Page>
  )
}

export default Farms
