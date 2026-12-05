import styled from 'styled-components'
import { Link as RouterLink } from 'react-router-dom'

const HomePage = styled.main`
  width: min(100%, 1120px);
  margin: 12px auto 0;
  padding: 40px 32px;
  color: ${({ theme }) => theme.colors.text1};
  background:
    radial-gradient(ellipse at 82% 4%, rgba(245, 196, 66, 0.2), transparent 36%),
    ${({ theme }) => theme.colors.bg1};
  border: 1px solid ${({ theme }) => theme.colors.bg3};
  border-radius: 24px;

  @media (max-width: 640px) {
    padding: 30px 20px;
    border-radius: 18px;
  }
`

const Eyebrow = styled.p`
  margin: 0 0 12px;
  color: ${({ theme }) => theme.colors.primary1};
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
`

const Title = styled.h1`
  max-width: 760px;
  margin: 0;
  font-size: clamp(36px, 6vw, 64px);
  line-height: 1.05;
  letter-spacing: -0.04em;
`

const Intro = styled.p`
  max-width: 660px;
  margin: 18px 0 26px;
  color: ${({ theme }) => theme.colors.text2};
  font-size: 17px;
  line-height: 1.65;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
`

const ActionLink = styled(RouterLink)`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 46px;
  padding: 0 20px;
  border: 1px solid ${({ theme }) => theme.colors.primary1};
  border-radius: 12px;
  color: ${({ theme }) => theme.colors.text1};
  background: ${({ theme }) => theme.colors.primary1};
  font-weight: 700;
  text-decoration: none;
  transition: filter 0.15s ease;

  &:hover {
    filter: brightness(1.08);
  }

  &:last-child {
    color: ${({ theme }) => theme.colors.primary1};
    background: transparent;
  }
`

export default function Home() {
  return (
    <HomePage>
      <Eyebrow>CheeseSwap · BNB Smart Chain</Eyebrow>
      <Title>Trade and explore on BNB Smart Chain</Title>
      <Intro>
        Swap tokens, explore liquidity, and follow market activity with CheeseSwap’s trading and
        analytics tools.
      </Intro>
      <Actions>
        <ActionLink to="/swap">Start swapping</ActionLink>
        <ActionLink to="/analytics/home">Explore analytics</ActionLink>
      </Actions>
    </HomePage>
  )
}
