import React, { useMemo, useState } from 'react'
import styled from 'styled-components'
import { Contract, MaxUint256, TransactionResponse, formatUnits, parseUnits } from 'ethers'
import { ChainId, Token } from '@cheeseswapv2/sdk'
import { Link } from 'react-router-dom'
import CurrencyLogo from '../../components/CurrencyLogo'
import { useActiveWeb3React } from '../../hooks'
import { useWeb3 } from '../../providers/Web3Provider'
import { useTransactionAdder } from '../../state/transactions/hooks'
import { useWalletModalToggle } from '../../state/application/hooks'
import { useTokenContract } from '../../hooks/useContract'
import { MANGO_FARM_CHAIN_ID, MANGO_FARM_MASTER_CHEF, MANGO_FARM_TOKEN_ADDRESSES } from './config'
import { MANGO_MASTER_CHEF_ABI } from './abi'
import { MangoFarmPool } from './useMangoFarmData'

const Card = styled.article`
  display: flex;
  flex-direction: column;
  min-width: 0;
  padding: 22px;
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 20px;
  background: ${({ theme }) => theme.colors.bg1};
  box-shadow: 0 12px 30px ${({ theme }) => theme.colors.shadow1};
  transition: border-color 160ms ease, transform 160ms ease;

  &:hover {
    border-color: ${({ theme }) => theme.colors.primary1};
    transform: translateY(-2px);
  }
`

const CardHeading = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
`

const TokenLogos = styled.div`
  display: flex;
  flex: 0 0 52px;
  align-items: center;

  > div + div {
    margin-left: -13px;
    outline: 3px solid ${({ theme }) => theme.colors.bg1};
    border-radius: 50%;
  }
`

const PoolName = styled.div`
  min-width: 0;

  strong {
    display: block;
    overflow: hidden;
    font-size: 1.05rem;
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  span {
    display: block;
    margin-top: 4px;
    color: ${({ theme }) => theme.colors.text3};
    font-size: 0.75rem;
  }
`

const LiveTag = styled.span`
  margin-left: auto;
  padding: 6px 9px;
  border-radius: 999px;
  background: ${({ theme }) => theme.colors.primary6};
  color: ${({ theme }) => theme.colors.primaryText1};
  font-size: 0.67rem;
  font-weight: 800;
  letter-spacing: 0.06em;
  text-transform: uppercase;
`

const Metrics = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin-top: 22px;
`

const Metric = styled.div`
  min-width: 0;
  padding: 13px 14px;
  border-radius: 13px;
  background: ${({ theme }) => theme.colors.bg2};

  span {
    display: block;
    margin-bottom: 7px;
    color: ${({ theme }) => theme.colors.text3};
    font-size: 0.68rem;
    font-weight: 800;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  strong {
    display: block;
    overflow: hidden;
    font-size: 1rem;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`

const UserPosition = styled.div`
  display: flex;
  justify-content: space-between;
  gap: 12px;
  margin-top: 16px;
  padding: 0 2px;
  color: ${({ theme }) => theme.colors.text2};
  font-size: 0.82rem;

  strong {
    color: ${({ theme }) => theme.colors.text1};
    font-variant-numeric: tabular-nums;
  }
`

const AmountLabel = styled.label`
  display: block;
  margin-top: 18px;
  color: ${({ theme }) => theme.colors.text2};
  font-size: 0.75rem;
  font-weight: 700;
`

const AmountControl = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 7px;
  padding: 6px 8px 6px 13px;
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 12px;
  background: ${({ theme }) => theme.colors.bg2};

  input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: ${({ theme }) => theme.colors.text1};
    font-size: 0.95rem;
    font-variant-numeric: tabular-nums;
  }

  button {
    padding: 6px 8px;
    border: 0;
    border-radius: 8px;
    background: ${({ theme }) => theme.colors.primary6};
    color: ${({ theme }) => theme.colors.primaryText1};
    cursor: pointer;
    font-size: 0.67rem;
    font-weight: 800;
  }
`

const Available = styled.div`
  margin-top: 6px;
  color: ${({ theme }) => theme.colors.text3};
  font-size: 0.72rem;
  text-align: right;
`

const Actions = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
  margin-top: 16px;
`

const ActionButton = styled.button<{ $primary?: boolean }>`
  min-height: 42px;
  padding: 0 12px;
  border: 1px solid ${({ $primary, theme }) => ($primary ? theme.colors.primary1 : theme.colors.bg3)};
  border-radius: 11px;
  background: ${({ $primary, theme }) => ($primary ? theme.colors.primary1 : theme.colors.bg2)};
  color: ${({ $primary, theme }) => ($primary ? theme.colors.white : theme.colors.text1)};
  cursor: pointer;
  font-size: 0.81rem;
  font-weight: 800;
  grid-column: ${({ $primary }) => ($primary ? '1 / -1' : 'auto')};
  opacity: ${({ disabled }) => (disabled ? 0.55 : 1)};

  &:hover:not(:disabled) {
    filter: brightness(1.05);
  }

  &:disabled {
    cursor: not-allowed;
  }
`

const CardLinks = styled.div`
  display: flex;
  justify-content: space-between;
  margin-top: 18px;
  font-size: 0.75rem;

  a {
    color: ${({ theme }) => theme.colors.primaryText1};
    text-decoration: none;
  }

  a:hover {
    text-decoration: underline;
  }
`

const ActionError = styled.p`
  margin: 12px 0 0;
  color: ${({ theme }) => theme.colors.red1};
  font-size: 0.75rem;
  line-height: 1.4;
  overflow-wrap: anywhere;
`

const formatTokenAmount = (amount: bigint) =>
  Number(formatUnits(amount, 18)).toLocaleString('en-US', { maximumFractionDigits: 4 })

const formatUsd = (amount: number) =>
  new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    notation: 'compact',
    maximumFractionDigits: 2
  }).format(amount)

interface FarmCardProps {
  farm: MangoFarmPool
}

export default function FarmCard({ farm }: FarmCardProps) {
  const { account } = useActiveWeb3React()
  const { chainId, isWrongNetwork, signer, switchNetwork } = useWeb3()
  const addTransaction = useTransactionAdder()
  const toggleWalletModal = useWalletModalToggle()
  const stakeTokenContract = useTokenContract(farm.stakeTokenAddress)
  const [amount, setAmount] = useState('')
  const [working, setWorking] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const amountRaw = useMemo(() => {
    try {
      return amount ? parseUnits(amount, 18) : 0n
    } catch {
      return 0n
    }
  }, [amount])
  const tokens = useMemo(
    () =>
      farm.tokenSymbols.map(
        (symbol) =>
          new Token(ChainId.MAINNET, MANGO_FARM_TOKEN_ADDRESSES[symbol], 18, symbol)
      ),
    [farm.tokenSymbols]
  )
  const amountIsValid = amountRaw > 0n && amountRaw <= farm.walletBalance
  const needsApproval = amountRaw > 0n && farm.allowance < amountRaw
  const isOnBsc = chainId === MANGO_FARM_CHAIN_ID && !isWrongNetwork

  const submitTransaction = async (summary: string, action: () => Promise<TransactionResponse>) => {
    setActionError(null)
    setWorking(summary)
    try {
      const response = await action()
      addTransaction(response, { summary })
      setAmount('')
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Transaction failed. Check your wallet for details.')
    } finally {
      setWorking(null)
    }
  }

  const approve = () => {
    if (!stakeTokenContract || !amountIsValid) return
    return submitTransaction(`Approve ${farm.tokenSymbols.join('/')} farm token`, async () => {
      return stakeTokenContract.approve(MANGO_FARM_MASTER_CHEF, MaxUint256)
    })
  }

  const chef = useMemo(() => {
    if (!signer) return null
    return new Contract(MANGO_FARM_MASTER_CHEF, MANGO_MASTER_CHEF_ABI, signer)
  }, [signer])

  const stake = () => {
    if (!chef || !amountIsValid) return
    return submitTransaction(`Stake ${farm.tokenSymbols.join('/')} farm`, async () => {
      return chef.deposit(farm.pid, amountRaw)
    })
  }

  const unstake = () => {
    if (!chef || amountRaw <= 0n || amountRaw > farm.stakedBalance) return
    return submitTransaction(`Withdraw ${farm.tokenSymbols.join('/')} farm`, async () => {
      return chef.withdraw(farm.pid, amountRaw)
    })
  }

  const harvest = () => {
    if (!chef || farm.pendingRewards === 0n) return
    return submitTransaction(`Harvest MANGO from farm ${farm.pid}`, async () => {
      return chef.deposit(farm.pid, 0n)
    })
  }

  const switchToBsc = async () => {
    setActionError(null)
    setWorking('Switch network')
    try {
      await switchNetwork()
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to switch network.')
    } finally {
      setWorking(null)
    }
  }

  const farmLabel = farm.tokenSymbols.join(' / ')
  const tokenAddress = farm.tokenSymbols[0]
  const quoteAddress = farm.tokenSymbols[1]

  return (
    <Card>
      <CardHeading>
        <TokenLogos>
          {tokens.map((token) => (
            <div key={token.address}>
              <CurrencyLogo currency={token} size="34px" />
            </div>
          ))}
        </TokenLogos>
        <PoolName>
          <strong>{farmLabel}</strong>
          <span>{farm.kind === 'lp' ? 'Liquidity provider farm' : 'Single-token farm'}</span>
        </PoolName>
        <LiveTag>Live</LiveTag>
      </CardHeading>

      <Metrics>
        <Metric>
          <span>APR</span>
          <strong>{farm.apr.toLocaleString('en-US', { maximumFractionDigits: 2 })}%</strong>
        </Metric>
        <Metric>
          <span>Farm TVL</span>
          <strong>{formatUsd(farm.tvlUsd)}</strong>
        </Metric>
      </Metrics>

      <UserPosition>
        <span>Your staked {farm.kind === 'lp' ? 'LP' : farm.tokenSymbols[0]}</span>
        <strong>{formatTokenAmount(farm.stakedBalance)}</strong>
      </UserPosition>
      <UserPosition>
        <span>Pending MANGO</span>
        <strong>{formatTokenAmount(farm.pendingRewards)}</strong>
      </UserPosition>
      <UserPosition>
        <span>Deposit fee</span>
        <strong>{(farm.depositFeeBps / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%</strong>
      </UserPosition>

      {account && isOnBsc && (
        <>
          <AmountLabel htmlFor={`mango-farm-amount-${farm.pid}`}>Stake or withdraw amount</AmountLabel>
          <AmountControl>
            <input
              id={`mango-farm-amount-${farm.pid}`}
              inputMode="decimal"
              onChange={(event) => setAmount(event.target.value)}
              placeholder="0.0"
              value={amount}
            />
            <button type="button" onClick={() => setAmount(formatUnits(farm.walletBalance, 18))}>MAX</button>
          </AmountControl>
          <Available>Available: {formatTokenAmount(farm.walletBalance)}</Available>
        </>
      )}

      {!account ? (
        <ActionButton $primary onClick={toggleWalletModal}>Connect wallet</ActionButton>
      ) : !isOnBsc ? (
        <ActionButton $primary disabled={working !== null} onClick={switchToBsc}>
          {working === 'Switch network' ? 'Switching…' : 'Switch to BNB Chain'}
        </ActionButton>
      ) : (
        <Actions>
          {needsApproval ? (
            <ActionButton $primary disabled={!amountIsValid || working !== null} onClick={approve}>
              {working ?? 'Approve token'}
            </ActionButton>
          ) : (
            <ActionButton $primary disabled={!amountIsValid || working !== null} onClick={stake}>
              {working ?? 'Stake'}
            </ActionButton>
          )}
          <ActionButton
            disabled={amountRaw <= 0n || amountRaw > farm.stakedBalance || working !== null}
            onClick={unstake}
          >
            Unstake
          </ActionButton>
          <ActionButton disabled={farm.pendingRewards === 0n || working !== null} onClick={harvest}>
            Harvest MANGO
          </ActionButton>
        </Actions>
      )}

      {actionError && <ActionError role="alert">{actionError}</ActionError>}

      <CardLinks>
        {farm.kind === 'lp' && quoteAddress ? (
          <Link
            to={`/add/${MANGO_FARM_TOKEN_ADDRESSES[tokenAddress]}/${MANGO_FARM_TOKEN_ADDRESSES[quoteAddress]}`}
          >
            Add liquidity
          </Link>
        ) : (
          <a
            href={`https://bscscan.com/token/${farm.stakeTokenAddress}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            View token
          </a>
        )}
        <a
          href={`https://bscscan.com/${farm.kind === 'lp' ? 'address' : 'token'}/${farm.kind === 'lp' ? farm.pair : farm.stakeTokenAddress}`}
          target="_blank"
          rel="noopener noreferrer"
        >
          View on BscScan
        </a>
      </CardLinks>
    </Card>
  )
}
