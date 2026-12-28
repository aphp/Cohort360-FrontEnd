import * as Sentry from '@sentry/browser'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { pageName, scrub, startTelemetry } from '../telemetry'

const IPP = '8001234567'
const NAME = 'DUPONT'

describe('scrub', () => {
  it.each([
    [`NDA${IPP}`, 'NDA[id]'],
    ['/cohort/12345678-1234-4234-8234-123456789012', '/cohort/12345678-1234-4234-8234-123456789012'],
    ["/patient-search/O'Connor/jean", '/patient-search/[id]'],
    ['/patients/abc-12/documents?search=dupont', '/patients/[id]/documents'],
    ['GET /api/fhir/Patient/abc-12?_text=dupont', 'GET /api/fhir/Patient/[id]'],
    ['POST /api/fhir/Patient/_search', 'POST /api/fhir/Patient/_search'],
    ['GET /api/back/users/7069146/check/', 'GET /api/back/users/[id]/check/']
  ])('%s', (raw, expected) => {
    expect(scrub(raw)).toBe(expected)
  })
})

describe('pageName', () => {
  it.each([
    [`/patients/${IPP}/documents`, '/patients/[id]/documents'],
    ['/researches/cohorts/12', '/researches/cohorts/[id]'],
    ['/cohort/new/12345678-1234-4234-8234-123456789012/3', '/cohort/new/[id]/[id]'],
    ['/home', '/home']
  ])('%s', (pathname, expected) => {
    expect(pageName(pathname)).toBe(expected)
  })
})

describe('startTelemetry', () => {
  const send = vi.fn()

  // le SDK n'instrumente fetch qu'une fois
  beforeAll(() => void vi.stubGlobal('fetch', send))
  afterAll(() => void vi.unstubAllGlobals())

  beforeEach(() => {
    send.mockReset().mockImplementation(async () => new Response('{}'))
    window.history.replaceState({}, '', `/patient-search/${NAME}`)
    startTelemetry(
      { dsn: 'http://key@relay.test:3000/1', environment: 'dev', release: 'x', tracesSampleRate: 1 },
      '/api/back'
    )
  })

  afterEach(async () => {
    await Sentry.close()
    Sentry.getCurrentScope().setClient(undefined)
    document.body.innerHTML = ''
  })

  const tunnelled = () => send.mock.calls.filter(([url]) => String(url).startsWith('/sentry-tunnel'))

  const sent = async () => {
    Sentry.getActiveSpan()?.end()
    await Sentry.flush()
    const text = (body: string | Uint8Array) => (typeof body === 'string' ? body : new TextDecoder().decode(body))
    return tunnelled()
      .map(([, init]) => text(init.body))
      .join('\n')
  }

  it('reports an error without personal data', async () => {
    document.body.innerHTML = `<h1 id="${NAME}" title="${NAME}">${NAME}</h1>`
    document.querySelector('h1')?.click()
    console.warn(NAME)
    await fetch(`/api/fhir/Patient/${IPP}?_text=${NAME}`)
    Sentry.captureException(new SyntaxError(`Unexpected token, "${NAME} ${IPP}" is not valid JSON`), {
      extra: { response: NAME }
    })

    const body = await sent()
    expect(tunnelled()).toHaveLength(send.mock.calls.length - 1)
    expect(body).toContain('is not valid JSON')
    expect(body).toContain('/api/fhir/Patient/[id]')
    expect(body).toContain('"environment":"dev"')
    expect(body).not.toContain(IPP)
    expect(body).not.toContain(NAME)
  })

  it('names a navigation after the page it leads to', async () => {
    Sentry.getActiveSpan()?.end()
    window.history.pushState({}, '', `/patients/${IPP}/documents?search=${NAME}`)

    const body = await sent()
    expect(body).toContain('"name":"/patients/[id]/documents"')
    expect(body).toContain('"name":"/patient-search/[id]"')
    expect(body).not.toContain(IPP)
    expect(body).not.toContain(NAME)
  })

  it('only sends trace headers to the backend', async () => {
    await fetch('/api/fhir/metadata')
    await fetch('/api/back/users/')

    const headers = send.mock.calls.map(([url, init]) => [url, JSON.stringify([...new Headers(init?.headers)])])
    expect(headers.find(([url]) => url === '/api/fhir/metadata')?.[1]).not.toContain('sentry-trace')
    expect(headers.find(([url]) => url === '/api/back/users/')?.[1]).toContain('sentry-trace')
  })
})
