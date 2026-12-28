import * as Sentry from '@sentry/browser'

export type TelemetryConfig = {
  dsn: string
  environment: string
  release: string
  tracesSampleRate: number
}

type SpanOptions = Parameters<typeof Sentry.startSpan>[0]

const QUOTED = /"[^"]*(?:"|$)/g
const QUERY = /\?\S*/g
const PATIENT_SEARCH = /(\/patient-search\/)\S+/g
const USER_PATH = /(\/(?:user-profile|users)\/)[^\s/?#]+/g
const PATIENT_RESOURCE =
  /\b(patients?|encounter|documentreference|condition|procedure|claim|observation|imagingstudy|medication\w*|questionnaireresponse)\/(?![_$])[^\s/?#]+/gi
// IPP et NDA sont de longues suites de chiffres, qu'un UUID peut aussi contenir
const UUID_OR_IDENTIFIER = /(\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b)|\d{8,}/gi

export const scrub = (text: string): string =>
  text
    .replace(QUERY, '')
    .replace(PATIENT_SEARCH, '$1[id]')
    .replace(USER_PATH, '$1[id]')
    .replace(PATIENT_RESOURCE, '$1/[id]')
    .replace(UUID_OR_IDENTIFIER, (_match, uuid?: string) => uuid ?? '[id]')

const scrubTree = <T>(value: T): T => {
  if (typeof value === 'string') return scrub(value) as T
  if (Array.isArray(value)) return value.map(scrubTree) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, scrubTree(item)])) as T
  }
  return value
}

const beforeSend = (event: Sentry.ErrorEvent): Sentry.ErrorEvent => {
  for (const exception of event.exception?.values ?? []) {
    // JSON.parse cite entre guillemets le texte qu'il refuse
    exception.value = scrub((exception.value ?? '').replace(QUOTED, '"…"'))
    exception.stacktrace = scrubTree(exception.stacktrace)
  }
  event.request = scrubTree(event.request)
  event.transaction = scrubTree(event.transaction)
  // un rejet sans Error y recopie l'objet rejeté, donc parfois une réponse FHIR
  delete event.extra
  return event
}

export const pageName = (pathname: string): string => scrub(pathname).replace(/\/[^/]*\d[^/]*/g, '/[id]')

const named = (options: SpanOptions, url: string): SpanOptions => ({
  ...options,
  name: pageName(new URL(url).pathname),
  attributes: { ...options.attributes, 'sentry.segment.name.source': 'custom' }
})

export const startTelemetry = (config: TelemetryConfig, backendUrl: string) => {
  const client = Sentry.init({
    ...config,
    tunnel: '/sentry-tunnel',
    tracePropagationTargets: [backendUrl],
    integrations: (defaults) => [
      ...defaults.filter(({ name }) => !['Breadcrumbs', 'Console', 'LinkedErrors'].includes(name)),
      // les sélecteurs d'éléments portent des noms de patients : ni clics, ni mesures qui citent un élément
      Sentry.breadcrumbsIntegration({ dom: false }),
      Sentry.browserTracingIntegration({
        enableLongAnimationFrame: false,
        webVitals: { ignore: ['cls', 'inp', 'lcp'] },
        beforeStartSpan: (options) => (options.op === 'pageload' ? named(options, window.location.href) : options)
      })
    ],
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { allow: ['user-agent'] }, response: false },
      httpBodies: [],
      urlQueryParams: false,
      stackFrameVariables: false
    },
    beforeBreadcrumb: scrubTree,
    beforeSend,
    beforeSendSpan: (span) => ({ ...span, name: scrub(span.name), attributes: scrubTree(span.attributes) })
  })

  // émis avant le changement d'URL : window.location désigne encore la page quittée
  client?.on('beforeStartNavigationSpan', (options, navigation) => {
    if (navigation?.url) Object.assign(options, named(options, navigation.url))
  })
}
