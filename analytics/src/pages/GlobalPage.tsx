import React, { useEffect } from 'react'
import { withRouter } from 'react-router-dom'
import styled from 'styled-components'

import { AutoColumn } from '../components/Column'
import PairList from '../components/PairList'
import TopTokenList from '../components/TokenList'
import TxnList from '../components/TxnList'
import GlobalChart from '../components/GlobalChart'
import Search from '../components/Search'
import GlobalStats from '../components/GlobalStats'

import { useGlobalTransactions } from '../contexts/GlobalData'
import { useAllPairData } from '../contexts/PairData'
import Panel from '../components/Panel'
import { useAllTokenData } from '../contexts/TokenData'
import { CustomLink } from '../components/Link'

import { PageWrapper, ContentWrapper } from '../components'

const PageIntro = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: flex-end;
  gap: 20px;
  width: 100%;
  margin-bottom: 20px;

  @media screen and (max-width: 700px) {
    align-items: flex-start;
    flex-direction: column;
  }
`

const IntroCopy = styled.p`
  margin: 8px 0 0;
  color: ${({ theme }) => theme.text3};
  font-size: 14px;
  line-height: 1.5;
`

const PageTitle = styled.h1`
  margin: 0;
  color: ${({ theme }) => theme.text1};
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 750;
  letter-spacing: -0.035em;
  line-height: 1.1;
`

const Eyebrow = styled.div`
  margin-bottom: 8px;
  color: ${({ theme }) => theme.primary1};
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.14em;
  text-transform: uppercase;
`

const NetworkBadge = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  border: 1px solid ${({ theme }) => theme.primary1};
  border-radius: 999px;
  color: ${({ theme }) => theme.primary1};
  background: ${({ theme }) => theme.primary6};
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
`

const NetworkDot = styled.span`
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: ${({ theme }) => theme.primary1};
  box-shadow: 0 0 0 4px ${({ theme }) => theme.primary6};
`

const PageContent = styled.div`
  min-width: 0;
`

const ChartGrid = styled.div`
  display: grid;
  width: 100%;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  align-items: start;

  @media screen and (max-width: 900px) {
    grid-template-columns: 1fr;
  }
`

const SectionHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 28px 0 10px;
`

const SectionTitle = styled.div`
  color: ${({ theme }) => theme.text1};
  font-size: 18px;
  font-weight: 700;
`

const SectionDescription = styled.div`
  margin-top: 4px;
  color: ${({ theme }) => theme.text3};
  font-size: 12px;
`

const AllLink = styled(CustomLink)`
  color: ${({ theme }) => theme.primary1};
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
`

function GlobalPage() {
  // get data for lists and totals
  const allPairs = useAllPairData()
  const allTokens = useAllTokenData()
  const transactions = useGlobalTransactions()

  // scrolling refs

  useEffect(() => {
    document.querySelector('body')?.scrollTo({
      behavior: 'smooth',
      top: 0
    })
  }, [])

  return (
    <PageWrapper>
      <ContentWrapper>
        <PageContent>
          <PageIntro>
            <div>
              <Eyebrow>CheeseSwap · Market intelligence</Eyebrow>
              <PageTitle>Analytics overview</PageTitle>
              <IntroCopy>Live liquidity, trading activity, and market trends across CheeseSwap.</IntroCopy>
            </div>
            <NetworkBadge>
              <NetworkDot />
              BNB Smart Chain
            </NetworkBadge>
          </PageIntro>
          <AutoColumn gap="20px" style={{ paddingBottom: '20px' }}>
            <Search />
            <GlobalStats />
          </AutoColumn>
          <ChartGrid>
            <Panel style={{ minHeight: '320px' }}>
              <GlobalChart display="liquidity" />
            </Panel>
            <Panel style={{ minHeight: '320px' }}>
              <GlobalChart display="volume" />
            </Panel>
          </ChartGrid>
          <SectionHeader>
            <div>
              <SectionTitle>Top tokens</SectionTitle>
              <SectionDescription>Leading assets by liquidity and trading activity</SectionDescription>
            </div>
            <AllLink to="/analytics/tokens">View all</AllLink>
          </SectionHeader>
          <Panel style={{ padding: '1.125rem 0' }}>
            <TopTokenList tokens={allTokens} />
          </Panel>
          <SectionHeader>
            <div>
              <SectionTitle>Top pairs</SectionTitle>
              <SectionDescription>Liquidity pools ranked by activity and fees</SectionDescription>
            </div>
            <AllLink to="/analytics/pairs">View all</AllLink>
          </SectionHeader>
          <Panel style={{ padding: '1.125rem 0' }}>
            <PairList pairs={allPairs} />
          </Panel>
          <SectionHeader>
            <div>
              <SectionTitle>Recent transactions</SectionTitle>
              <SectionDescription>Latest swaps across the exchange</SectionDescription>
            </div>
          </SectionHeader>
          <Panel style={{ marginBottom: '1rem' }}>
            <TxnList transactions={transactions} />
          </Panel>
        </PageContent>
      </ContentWrapper>
    </PageWrapper>
  )
}

export default withRouter(GlobalPage)
