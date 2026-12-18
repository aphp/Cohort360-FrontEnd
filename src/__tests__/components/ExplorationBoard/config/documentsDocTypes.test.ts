import { afterEach, describe, expect, it, vi } from 'vitest'
import { docTypesFixture } from '__tests__/data/docTypes'
import { setAllDocTypes } from 'utils/docTypesHelper'

const { mockFetchDocumentReference, mockApiBackendGet } = vi.hoisted(() => ({
  mockFetchDocumentReference: vi.fn(),
  mockApiBackendGet: vi.fn()
}))

vi.mock('services/aphp/callApi', () => ({
  fetchDocumentReference: (...args: unknown[]) => mockFetchDocumentReference(...args)
}))

vi.mock('services/apiBackend', () => ({
  default: { get: (...args: unknown[]) => mockApiBackendGet(...args) }
}))

vi.mock('utils/encounter', () => ({
  // vue patient : les documents sont renvoyés tels quels
  linkElementWithEncounter: async (documents: unknown[]) => documents
}))

import { documentsConfig } from 'components/ExplorationBoard/config/documents'
import { Direction, Order, SearchByTypes } from 'types/searchCriterias'

const document = {
  resourceType: 'DocumentReference',
  id: 'd1',
  status: 'current',
  type: { coding: [{ code: 'CR-TELECONS' }] },
  content: []
}

const fetchParams = {
  size: 20,
  page: 1,
  searchInput: '',
  orderBy: { orderBy: Order.DATE, orderDirection: Direction.DESC },
  includeFacets: false
}

const filters = {
  nda: '',
  ipp: '',
  executiveUnits: [],
  encounterStatus: [],
  durationRange: [null, null],
  docStatuses: [],
  docTypes: [],
  onlyPdfAvailable: false,
  excludeImportedDocuments: true
}

describe('documents - libellés des types de documents', () => {
  afterEach(() => {
    vi.clearAllMocks()
    setAllDocTypes(docTypesFixture)
  })

  it('charge le référentiel avec la liste pour afficher le libellé du type plutôt que son code', async () => {
    setAllDocTypes({ chapters: [], docTypes: [] }) // référentiel pas encore chargé
    mockApiBackendGet.mockResolvedValue({ data: docTypesFixture })
    mockFetchDocumentReference.mockResolvedValue({
      data: { resourceType: 'Bundle', total: 1, entry: [{ resource: document }] }
    })
    const config = documentsConfig(false, { id: 'p1', infos: { hospits: [] } } as never, ['g1'])

    const data = await config.fetchList(fetchParams, { filters, searchBy: SearchByTypes.TEXT } as never)
    const table = config.mapToTable!(data as never, false)

    expect(mockApiBackendGet).toHaveBeenCalledWith('/cohort/doc-types/')
    expect(JSON.stringify(table.rows)).toContain('CR Téléconsultation')
  })

  it('affiche la liste avec les codes quand le référentiel ne peut pas être chargé', async () => {
    setAllDocTypes({ chapters: [], docTypes: [] })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mockApiBackendGet.mockResolvedValue(new Error('Request failed with status code 500'))
    mockFetchDocumentReference.mockResolvedValue({
      data: { resourceType: 'Bundle', total: 1, entry: [{ resource: document }] }
    })
    const config = documentsConfig(false, { id: 'p1', infos: { hospits: [] } } as never, ['g1'])

    const data = await config.fetchList(fetchParams, { filters, searchBy: SearchByTypes.TEXT } as never)

    expect(data.list).toHaveLength(1)
    expect(JSON.stringify(config.mapToTable!(data as never, false).rows)).toContain('CR-TELECONS')
  })
})
