import React from 'react'
import { Text } from '@pizzafinance/ui-sdk'
import { useWallet } from '@binance-chain/bsc-use-wallet'
import BigNumber from 'bignumber.js'
import useI18n from 'hooks/useI18n'
import useAllEarnings from 'hooks/useAllEarnings'
import CardValue from './CardValue'

const PizzaHarvestBalance = () => {
  const TranslateString = useI18n()
  const { account } = useWallet()
  // Filter out Pid-0 earnings (assuming useAllEarnings returns array of earnings by pid order)
  const allEarnings = useAllEarnings()
  // Remove Pid-0 (first element)
  const filteredEarnings = allEarnings.slice(1)
  const earningsSum = filteredEarnings.reduce((accum, earning) => {
    return accum + new BigNumber(earning).div(new BigNumber(10).pow(18)).toNumber()
  }, 0)

  if (!account) {
    return (
      <Text color="textDisabled" style={{ lineHeight: '60px' }}>
        {TranslateString(298, 'Locked')}
      </Text>
    )
  }

  return <CardValue value={earningsSum} />
}

export default PizzaHarvestBalance
