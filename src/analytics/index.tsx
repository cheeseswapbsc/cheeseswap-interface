import React from 'react'
import { useDarkModeManager } from '../state/user/hooks'
import AnalyticsApp from '../../analytics/src/App'
import ApplicationContextProvider from '../../analytics/src/contexts/Application'
import GlobalDataContextProvider from '../../analytics/src/contexts/GlobalData'
import LocalStorageContextProvider, {
  Updater as LocalStorageContextUpdater
} from '../../analytics/src/contexts/LocalStorage'
import PairDataContextProvider, {
  Updater as PairDataContextUpdater
} from '../../analytics/src/contexts/PairData'
import TokenDataContextProvider, {
  Updater as TokenDataContextUpdater
} from '../../analytics/src/contexts/TokenData'
import UserContextProvider from '../../analytics/src/contexts/User'
import AnalyticsThemeProvider, { GlobalStyle } from '../../analytics/src/Theme'

function AnalyticsUpdaters() {
  return (
    <>
      <LocalStorageContextUpdater />
      <PairDataContextUpdater />
      <TokenDataContextUpdater />
    </>
  )
}

export default function Analytics() {
  const [isDark] = useDarkModeManager()

  return (
    <LocalStorageContextProvider>
      <ApplicationContextProvider>
        <TokenDataContextProvider>
          <GlobalDataContextProvider>
            <PairDataContextProvider>
              <UserContextProvider>
                <AnalyticsUpdaters />
                <AnalyticsThemeProvider darkMode={isDark}>
                  <GlobalStyle />
                  <AnalyticsApp />
                </AnalyticsThemeProvider>
              </UserContextProvider>
            </PairDataContextProvider>
          </GlobalDataContextProvider>
        </TokenDataContextProvider>
      </ApplicationContextProvider>
    </LocalStorageContextProvider>
  )
}
