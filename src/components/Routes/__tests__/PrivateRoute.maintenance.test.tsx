import { configureStore } from '@reduxjs/toolkit'
import { act, render, screen, waitFor } from '@testing-library/react'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { mockMaintenance, mockPost } = vi.hoisted(() => ({ mockMaintenance: vi.fn(), mockPost: vi.fn() }))

vi.mock('state', async () => {
  const { useDispatch, useSelector } = await import('react-redux')
  return { useAppDispatch: useDispatch, useAppSelector: useSelector }
})

vi.mock('services/aphp', () => ({
  default: { practitioner: { maintenance: mockMaintenance, logout: vi.fn() } }
}))

vi.mock('services/apiBackend', () => ({ default: { post: mockPost } }))

vi.mock('services/aphp/serviceFhirConfig', () => ({ updateConfigFromFhirMetadata: vi.fn() }))

vi.mock('hooks/onboarding/useOnboardingEnabled', () => ({ default: () => true }))

vi.mock('hooks/onboarding/useOnboardingStatus', () => ({
  default: () => ({ status: { onboarding_completed_at: null }, statusPending: false })
}))

vi.mock('components/Snackbar/Snackbar', () => ({ default: () => null }))

vi.mock('../LeftSideBar/LeftSideBar', () => ({ default: () => null }))

vi.mock('../AppNavigation/config', () => ({
  default: () => [
    {
      name: 'onboarding',
      path: '/onboarding',
      isPrivate: true,
      displaySideBar: false,
      element: <div>onboarding journey</div>
    }
  ]
}))

import { AppConfig, type AppConfig as AppConfigType } from 'config'
import { ACCESS_TOKEN, REFRESH_TOKEN } from 'constants.js'
import autoLogout from 'state/autoLogout'
import me, { type MeState } from 'state/me'
import AppNavigation from '../AppNavigation/AppNavigation'

const REFRESH_INTERVAL_MS = 50
const MAINTENANCE_TITLE = 'Cohort360 est temporairement indisponible'

class FakeWebSocket {
  static readonly instances: FakeWebSocket[] = []
  readyState = 0
  onopen?: (event: object) => void
  onmessage?: (event: { data: string }) => void
  onclose?: (event: object) => void

  constructor() {
    FakeWebSocket.instances.push(this)
    setTimeout(() =>
      act(() => {
        this.readyState = 1
        this.onopen?.({})
      })
    )
  }

  send = vi.fn()

  close() {
    this.readyState = 3
    this.onclose?.({})
  }
}

const openSockets = () => FakeWebSocket.instances.filter(({ readyState }) => readyState === 1)

const waitForOpenSocket = () => waitFor(() => expect(openSockets()).toHaveLength(1))

const partialMaintenance = {
  active: true,
  type: 'partial',
  message: 'Rechargement de la base',
  maintenance_start: '',
  maintenance_end: '',
  is_data_saved_message_hidden: false
}

const pushMaintenance = (active: boolean) =>
  act(() => {
    const data = JSON.stringify({ type: 'maintenance', info: { ...partialMaintenance, active } })
    openSockets().forEach((socket) => socket.onmessage?.({ data }))
  })

const renderApp = () => {
  const user = { id: 'user-1', displayName: 'Jane Doe', maintenance: { ...partialMaintenance, active: false } }
  const store = configureStore({
    reducer: { me, autoLogout },
    preloadedState: { me: user as MeState }
  })
  const system = {
    userTrackingBlacklist: [],
    wsProtocol: 'ws://',
    backendUrl: '/api/back',
    sessionTimeout: 780000,
    refreshTokenInterval: REFRESH_INTERVAL_MS
  }
  render(
    <Provider store={store}>
      <AppConfig.Provider value={{ system } as unknown as AppConfigType}>
        <AppNavigation />
      </AppConfig.Provider>
    </Provider>
  )
}

describe("PrivateRoute : maintenance partielle pendant l'onboarding", () => {
  beforeEach(() => {
    const token = `header.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 }))}.signature`
    localStorage.setItem(ACCESS_TOKEN, token)
    localStorage.setItem(REFRESH_TOKEN, 'refresh')
    window.history.pushState({}, '', '/onboarding')
    FakeWebSocket.instances.length = 0
    vi.stubGlobal('WebSocket', FakeWebSocket)
    mockMaintenance.mockResolvedValue({ status: 200, data: partialMaintenance })
    mockPost.mockResolvedValue({ status: 200, data: { access_token: token } })
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
  })

  it('bascule sur la maintenance puis revient au parcours sans rechargement', async () => {
    renderApp()
    await waitForOpenSocket()
    expect(screen.getByText('onboarding journey')).toBeInTheDocument()

    pushMaintenance(true)
    expect(screen.getByText(MAINTENANCE_TITLE)).toBeInTheDocument()
    expect(screen.getByText('Rechargement de la base')).toBeInTheDocument()
    expect(screen.getByText('Jane Doe')).toBeInTheDocument()
    expect(screen.queryByText('onboarding journey')).not.toBeInTheDocument()

    await waitForOpenSocket()
    pushMaintenance(false)
    expect(screen.getByText('onboarding journey')).toBeInTheDocument()
    expect(screen.queryByText(MAINTENANCE_TITLE)).not.toBeInTheDocument()
  })

  it("continue de rafraîchir le token sur l'écran de maintenance", async () => {
    renderApp()
    await waitForOpenSocket()
    pushMaintenance(true)
    expect(screen.getByText(MAINTENANCE_TITLE)).toBeInTheDocument()

    mockPost.mockClear()
    // The back-end repeats the message during the whole maintenance, more often than the token is refreshed
    const repeatedMessages = setInterval(() => pushMaintenance(true), REFRESH_INTERVAL_MS / 5)
    try {
      await waitFor(() => expect(mockPost).toHaveBeenCalledWith('/auth/refresh/', { refresh_token: 'refresh' }))
    } finally {
      clearInterval(repeatedMessages)
    }
  })
})
