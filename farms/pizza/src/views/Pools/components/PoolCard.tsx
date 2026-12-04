import BigNumber from 'bignumber.js'
import React, { useState } from 'react'
import styled from 'styled-components'
import { Button, useModal, Image } from '@pizzafinance/ui-sdk'
// import { useWallet } from '@binance-chain/bsc-use-wallet'
// import UnlockButton from 'components/UnlockButton'
// import Label from 'components/Label'
// import { useERC20 } from 'hooks/useContract'
// import { usePastaApprove } from 'hooks/useApprove'
import useI18n from 'hooks/useI18n'
// import { usePastaStake } from 'hooks/useStake'
import { usePastaUnstake } from 'hooks/useUnstake'
// import useBlock from 'hooks/useBlock'
import { getBalanceNumber } from 'utils/formatBalance'
// import { usePastaHarvest } from 'hooks/useHarvest'
import Balance from 'components/Balance'
import { QuoteToken } from 'config/constants/types'
import { Pool } from 'state/types'
import WithdrawModal from './WithdrawModal'
import CardTitle from './CardTitle'
import Card from './Card'

interface PoolWithApy extends Pool {
  apy: BigNumber
}

interface HarvestProps {
  pool: PoolWithApy
}

const PoolCard: React.FC<HarvestProps> = ({ pool }) => {
  const {
    pastaId,
    image,
    tokenName,
    stakingTokenName,
    // stakingTokenAddress,
    apy,
    isFinished,
    userData,
  } = pool
  const TranslateString = useI18n()
  // ...existing code...
  const { onUnstake } = usePastaUnstake(pastaId)
  // const { onReward } = usePastaHarvest(pastaId, isBnbPool)

  // const [requestedApproval, setRequestedApproval] = useState(false)
  const [pendingTx, setPendingTx] = useState(false)

  const stakedBalance = new BigNumber(userData?.stakedBalance || 0)

  const isOldPasta = stakingTokenName === QuoteToken.PASTA
  const isCardActive = isFinished && stakedBalance?.toNumber() > 0

  // const convertedLimit = new BigNumber(stakingLimit).multipliedBy(new BigNumber(10).pow(tokenDecimals))

  const [onPresentWithdraw] = useModal(
    <WithdrawModal max={stakedBalance} onConfirm={onUnstake} tokenName={stakingTokenName} />,
  )

  // Removed unused handleApprove

  return (
    <Card isActive={isCardActive} isFinished={isFinished && pastaId !== 0}>
      <div style={{ padding: '24px' }}>
        {/* Pool Name */}
        <CardTitle isFinished={isFinished && pastaId !== 0}>
          {tokenName} {TranslateString(348, 'Pool')}
        </CardTitle>
        {/* Pool Logo */}
        <div style={{ margin: '16px 0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Image src={`/images/tokens/${image || tokenName}.png`} width={64} height={64} alt={tokenName} />
        </div>
        {/* APY */}
        <StyledDetails>
          <div style={{ flex: 1 }}>{TranslateString(352, 'APY')}:</div>
          {isFinished || isOldPasta || !apy || apy?.isNaN() || !apy?.isFinite() ? (
            '-'
          ) : (
            <Balance fontSize="14px" isDisabled={isFinished} value={apy?.toNumber()} decimals={2} unit="%" />
          )}
        </StyledDetails>
        {/* Your Stake */}
        <StyledDetails>
          <div style={{ flex: 1 }}>{TranslateString(384, 'Your Stake')}:</div>
          <Balance fontSize="14px" isDisabled={isFinished} value={getBalanceNumber(stakedBalance)} />
        </StyledDetails>
        {/* Unstake Button */}
        <div style={{ marginTop: '24px', display: 'flex', justifyContent: 'center' }}>
          <Button
            disabled={stakedBalance.eq(new BigNumber(0)) || pendingTx}
            onClick={
              isOldPasta
                ? async () => {
                    setPendingTx(true)
                    await onUnstake('0')
                    setPendingTx(false)
                  }
                : onPresentWithdraw
            }
          >
            {`Unstake ${stakingTokenName}`}
          </Button>
        </div>
      </div>
    </Card>
  )
}


const StyledDetails = styled.div`
  display: flex;
  font-size: 14px;
`

export default PoolCard
