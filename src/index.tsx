import React from 'react'
import ReactDOM from 'react-dom/client'
import { ThemeProvider, StyledEngineProvider } from '@mui/material'

import App from './App'
import theme from 'theme'
import { getConfig, initConfig } from 'config'
import './polyfills'

const root = ReactDOM.createRoot(document.getElementById('root') as HTMLElement)

await initConfig(root, () => (
  <StyledEngineProvider injectFirst>
    <ThemeProvider theme={theme}>
      <App />
    </ThemeProvider>
  </StyledEngineProvider>
))

const { sentry, backendUrl } = getConfig().system
if (sentry.dsn) {
  try {
    const { startTelemetry } = await import('utils/telemetry')
    startTelemetry(sentry, backendUrl)
  } catch (error) {
    console.error('Error while starting telemetry', error)
  }
}
