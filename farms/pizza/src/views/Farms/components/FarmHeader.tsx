import React from 'react'
import BigNumber from 'bignumber.js'
import styled from 'styled-components'

interface FarmHeaderProps {
  pizzaPriceUsd?: BigNumber
  totalValueLockedUsd?: BigNumber
}

const Header = styled.section`
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(2, minmax(150px, 0.42fr));
  align-items: center;
  gap: 20px;
  width: 100%;
  margin: 0 auto 32px;
  padding: clamp(22px, 4vw, 38px);
  color: ${({ theme }) => theme.colors.text};
  background:
    radial-gradient(ellipse at 0% 0%, ${({ theme }) => `${theme.colors.primary}18`}, transparent 48%),
    ${({ theme }) => theme.colors.card.background};
  border: 1px solid ${({ theme }) => theme.colors.borderColor};
  border-radius: 24px;
  box-shadow: 0 16px 42px rgba(0, 0, 0, 0.1);

  ${({ theme }) => theme.mediaWidth.upToMedium`
    grid-template-columns: minmax(0, 1fr) repeat(2, minmax(120px, 0.5fr));
    gap: 14px;
  `}

  ${({ theme }) => theme.mediaWidth.upToSmall`
    grid-template-columns: 1fr 1fr;
    padding: 22px 18px;
  `}
`

const FarmIdentity = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
  min-width: 0;

  ${({ theme }) => theme.mediaWidth.upToSmall`
    grid-column: 1 / -1;
    padding-bottom: 6px;
  `}
`

const FarmLogo = styled.div`
  display: grid;
  place-items: center;
  flex: 0 0 68px;
  width: 68px;
  height: 68px;
  padding: 9px;
  background: ${({ theme }) => theme.colors.background};
  border: 1px solid ${({ theme }) => theme.colors.borderColor};
  border-radius: 20px;

  img {
    display: block;
    width: 100%;
    height: 100%;
    object-fit: contain;
  }

  ${({ theme }) => theme.mediaWidth.upToSmall`
    flex-basis: 58px;
    width: 58px;
    height: 58px;
    border-radius: 17px;
  `}
`

const FarmName = styled.div`
  min-width: 0;

  h1 {
    margin: 0;
    font-size: clamp(1.45rem, 3.2vw, 2rem);
    font-weight: 800;
    line-height: 1.15;
    letter-spacing: -0.035em;
  }

  p {
    margin: 7px 0 0;
    color: ${({ theme }) => theme.colors.textSubtle};
    font-size: 0.9rem;
    line-height: 1.45;
  }
`

const Metric = styled.div`
  min-width: 0;
  padding: 16px 18px;
  background: ${({ theme }) => theme.colors.background};
  border: 1px solid ${({ theme }) => theme.colors.borderColor};
  border-radius: 16px;

  span {
    display: block;
    margin-bottom: 8px;
    color: ${({ theme }) => theme.colors.textSubtle};
    font-size: 0.72rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  strong {
    display: block;
    overflow: hidden;
    color: ${({ theme }) => theme.colors.text};
    font-size: clamp(1rem, 2vw, 1.3rem);
    font-weight: 800;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;
  }

  ${({ theme }) => theme.mediaWidth.upToSmall`
    padding: 14px;
  `}
`

const formatUsd = (value?: BigNumber, compact = false) => {
  if (!value || !value.isFinite() || value.isNegative()) return '—'
  if (compact) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      notation: 'compact',
      maximumFractionDigits: 2
    }).format(value.toNumber())
  }
  return `$${value.toSignificant(6)}`
}

const FarmHeader: React.FC<FarmHeaderProps> = ({ pizzaPriceUsd, totalValueLockedUsd }) => (
  <Header aria-label="Pizza Farm overview">
    <FarmIdentity>
      <FarmLogo>
        <img src="/images/tokens/PIZZA.png" alt="PIZZA token" />
      </FarmLogo>
      <FarmName>
        <h1>Pizza Farm</h1>
        <p>Stake liquidity tokens and earn PIZZA rewards</p>
      </FarmName>
    </FarmIdentity>
    <Metric>
      <span>PIZZA price</span>
      <strong>{formatUsd(pizzaPriceUsd?.isZero() ? undefined : pizzaPriceUsd)}</strong>
    </Metric>
    <Metric>
      <span>Farms TVL</span>
      <strong>{formatUsd(totalValueLockedUsd, true)}</strong>
    </Metric>
  </Header>
)

export default FarmHeader
