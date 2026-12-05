import React, { Suspense, useState } from 'react'
import { Route, Switch, Redirect } from 'react-router-dom'
import styled from 'styled-components'
import { ApolloProvider } from '@apollo/client'
import { client, isBlocksSubgraphConfigured } from './apollo/client'
import { isAddress } from './utils'
import PinnedData from './components/PinnedData'
import SideNav from './components/SideNav'
import { OVERVIEW_TOKEN_BLACKLIST, PAIR_BLACKLIST } from './constants'
import LocalLoader from './components/LocalLoader'

const GlobalPage = React.lazy(() => import('./pages/GlobalPage'))
const TokenPage = React.lazy(() => import('./pages/TokenPage'))
const PairPage = React.lazy(() => import('./pages/PairPage'))
const AccountPage = React.lazy(() => import('./pages/AccountPage'))
const AllTokensPage = React.lazy(() => import('./pages/AllTokensPage'))
const AllPairsPage = React.lazy(() => import('./pages/AllPairsPage'))
const AccountLookup = React.lazy(() => import('./pages/AccountLookup'))

const ANALYTICS_BASE = '/analytics'

const AppWrapper = styled.div`
  position: relative;
  width: 100%;
  min-height: 100%;
`
const BlockDataNotice = styled.div`
  margin: 12px 20px 0;
  padding: 10px 14px;
  border: 1px solid ${({ theme }) => theme.bg3};
  border-radius: 10px;
  color: ${({ theme }) => theme.text2};
  background: ${({ theme }) => theme.bg1};
  font-size: 13px;
`

const ContentWrapper = styled.div`
  display: grid;
  grid-template-columns: ${({ $sidebarCollapsed }) => ($sidebarCollapsed ? '64px' : '220px')} minmax(0, 1fr)
    ${({ $open }) => ($open ? '220px' : '64px')};

  @media screen and (max-width: 1400px) {
    grid-template-columns: ${({ $sidebarCollapsed }) => ($sidebarCollapsed ? '64px' : '220px')} minmax(0, 1fr);
  }

  @media screen and (max-width: 1080px) {
    grid-template-columns: 1fr;
    max-width: 100vw;
    overflow: hidden;
    grid-gap: 0;
  }
`

const Right = styled.div`
  position: fixed;
  right: 0;
  bottom: 0rem;
  z-index: 99;
  width: ${({ open }) => (open ? '220px' : '64px')};
  height: ${({ open }) => (open ? 'fit-content' : '64px')};
  overflow: auto;
  background-color: ${({ theme }) => theme.bg1};
  @media screen and (max-width: 1400px) {
    display: none;
  }
`

const Center = styled.div`
  height: 100%;
  min-width: 0;
  z-index: 9999;
  transition: width 0.25s ease;
  background-color: transparent;
`

/**
 * Wrap the component with the header and sidebar pinned tab
 */
const LayoutWrapper = ({ children, savedOpen, setSavedOpen, sidebarCollapsed, setSidebarCollapsed }) => {
  return (
    <>
      <ContentWrapper $open={savedOpen} $sidebarCollapsed={sidebarCollapsed}>
        <SideNav
          collapsed={sidebarCollapsed}
          onToggle={() => setSidebarCollapsed(value => !value)}
        />
        <Center id="center">{children}</Center>
        <Right open={savedOpen}>
          <PinnedData open={savedOpen} setSavedOpen={setSavedOpen} />
        </Right>
      </ContentWrapper>
    </>
  )
}

function App() {
  const [savedOpen, setSavedOpen] = useState(false)
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false)

  // Do not block app render on global data or latest block — pages will load their own data.

  return (
    <Suspense fallback={<LocalLoader fill="true" />}>
      <ApolloProvider client={client}>
          <AppWrapper className="analytics-root">
            {!isBlocksSubgraphConfigured && (
              <BlockDataNotice role="status">
                Historical charts require a configured REACT_APP_BLOCKS_SUBGRAPH endpoint.
              </BlockDataNotice>
            )}
            <Switch>
              <Route
                exact
                strict
                path={`${ANALYTICS_BASE}/token/:tokenAddress`}
                render={({ match }) => {
                  if (OVERVIEW_TOKEN_BLACKLIST.includes(match.params.tokenAddress.toLowerCase())) {
                    return <Redirect to={`${ANALYTICS_BASE}/home`} />
                  }
                  if (isAddress(match.params.tokenAddress.toLowerCase())) {
                    return (
                      <LayoutWrapper
                        savedOpen={savedOpen}
                        setSavedOpen={setSavedOpen}
                        sidebarCollapsed={sidebarCollapsed}
                        setSidebarCollapsed={setSidebarCollapsed}
                      >
                        <TokenPage address={match.params.tokenAddress.toLowerCase()} />
                      </LayoutWrapper>
                    )
                  } else {
                    return <Redirect to={`${ANALYTICS_BASE}/home`} />
                  }
                }}
              />
              <Route
                exact
                strict
                path={`${ANALYTICS_BASE}/pair/:pairAddress`}
                render={({ match }) => {
                  if (PAIR_BLACKLIST.includes(match.params.pairAddress.toLowerCase())) {
                    return <Redirect to={`${ANALYTICS_BASE}/home`} />
                  }
                  if (isAddress(match.params.pairAddress.toLowerCase())) {
                    return (
                      <LayoutWrapper
                        savedOpen={savedOpen}
                        setSavedOpen={setSavedOpen}
                        sidebarCollapsed={sidebarCollapsed}
                        setSidebarCollapsed={setSidebarCollapsed}
                      >
                        <PairPage pairAddress={match.params.pairAddress.toLowerCase()} />
                      </LayoutWrapper>
                    )
                  } else {
                    return <Redirect to={`${ANALYTICS_BASE}/home`} />
                  }
                }}
              />
              <Route
                exact
                strict
                path={`${ANALYTICS_BASE}/account/:accountAddress`}
                render={({ match }) => {
                  if (isAddress(match.params.accountAddress.toLowerCase())) {
                    return (
                      <LayoutWrapper
                        savedOpen={savedOpen}
                        setSavedOpen={setSavedOpen}
                        sidebarCollapsed={sidebarCollapsed}
                        setSidebarCollapsed={setSidebarCollapsed}
                      >
                        <AccountPage account={match.params.accountAddress.toLowerCase()} />
                      </LayoutWrapper>
                    )
                  } else {
                    return <Redirect to={`${ANALYTICS_BASE}/home`} />
                  }
                }}
              />

              <Route exact path={`${ANALYTICS_BASE}/home`}>
                <LayoutWrapper
                  savedOpen={savedOpen}
                  setSavedOpen={setSavedOpen}
                  sidebarCollapsed={sidebarCollapsed}
                  setSidebarCollapsed={setSidebarCollapsed}
                >
                  <GlobalPage />
                </LayoutWrapper>
              </Route>

              <Route exact path={`${ANALYTICS_BASE}/tokens`}>
                <LayoutWrapper
                  savedOpen={savedOpen}
                  setSavedOpen={setSavedOpen}
                  sidebarCollapsed={sidebarCollapsed}
                  setSidebarCollapsed={setSidebarCollapsed}
                >
                  <AllTokensPage />
                </LayoutWrapper>
              </Route>

              <Route exact path={`${ANALYTICS_BASE}/pairs`}>
                <LayoutWrapper
                  savedOpen={savedOpen}
                  setSavedOpen={setSavedOpen}
                  sidebarCollapsed={sidebarCollapsed}
                  setSidebarCollapsed={setSidebarCollapsed}
                >
                  <AllPairsPage />
                </LayoutWrapper>
              </Route>

              <Route exact path={`${ANALYTICS_BASE}/accounts`}>
                <LayoutWrapper
                  savedOpen={savedOpen}
                  setSavedOpen={setSavedOpen}
                  sidebarCollapsed={sidebarCollapsed}
                  setSidebarCollapsed={setSidebarCollapsed}
                >
                  <AccountLookup />
                </LayoutWrapper>
              </Route>

            <Redirect to={`${ANALYTICS_BASE}/home`} />
            </Switch>
        </AppWrapper>
    </ApolloProvider>
  </Suspense>
  )
}

export default App
