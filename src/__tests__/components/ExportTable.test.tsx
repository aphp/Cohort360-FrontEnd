import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { AppConfig, getConfig } from 'config'
import { TableInfo, TableSetting } from 'types/export'
import { Cohort } from 'types'
import { ResourceType } from 'types/requestCriterias'

// Mocks des dépendances lourdes (services, utils de count, store)
vi.mock('pages/ExportRequest/components/exportUtils', () => ({
  getResourceType: vi.fn(() => 'Patient'),
  getExportTableLabel: vi.fn(() => 'Patient'),
  fetchResourceCount2: vi.fn(async () => 42),
  fetchQuestionnaireResponseCountDetails: vi.fn(async () => [])
}))

vi.mock('services/aphp/serviceFilters', () => ({
  getProviderFilters: vi.fn(async () => [])
}))

const dispatch = vi.fn()
vi.mock('state', () => ({
  useAppDispatch: () => dispatch,
  useAppSelector: (selector: (s: unknown) => unknown) => selector({ me: { id: 'user-1' } })
}))

vi.mock('state/warningDialog', () => ({
  showDialog: vi.fn((p) => ({ type: 'show', payload: p })),
  hideDialog: vi.fn(() => ({ type: 'hide' }))
}))

import ExportTable from 'pages/ExportRequest/components/ExportTable'
import { fetchResourceCount2, getResourceType } from 'pages/ExportRequest/components/exportUtils'

const tableInfo: TableInfo = {
  name: 'person',
  columns: ['col1', 'col2'],
  fhirResourceName: 'Patient',
  isFhirStandard: true,
  isOmopStandard: false
}

const tableSetting: TableSetting = {
  tableName: 'person',
  isChecked: true,
  columns: ['col1'],
  fhirFilter: null,
  respectTableRelationships: true,
  pivotMergeColumns: [],
  pivotMergeIds: []
} as never

const cohort = { uuid: 'c1', group_id: 'g1', name: 'Cohorte' } as Cohort

const renderTable = (props: Partial<Parameters<typeof ExportTable>[0]> = {}) =>
  render(
    <AppConfig.Provider value={getConfig()}>
      <ExportTable
        exportTable={tableInfo}
        exportTableSettings={tableSetting}
        exportCohort={cohort}
        setError={vi.fn()}
        addNewTableSetting={vi.fn()}
        removeTableSetting={vi.fn()}
        onChangeTableSettings={vi.fn()}
        compatibilitiesTables={null}
        exportTypeFile="csv"
        oneFile={false}
        {...props}
      />
    </AppConfig.Provider>
  )

beforeEach(() => {
  vi.clearAllMocks()
})

describe('ExportTable', () => {
  it('affiche le libellé de la table', async () => {
    renderTable()
    expect(await screen.findByText('Patient')).toBeInTheDocument()
  })

  it('affiche le nombre de lignes récupéré via fetchResourceCount2', async () => {
    renderTable()
    await waitFor(() => {
      expect(screen.getByText(/42/)).toBeInTheDocument()
    })
  })

  it('permet de cocher/décocher la table', () => {
    const onChangeTableSettings = vi.fn()
    const addNewTableSetting = vi.fn()
    renderTable({ onChangeTableSettings, addNewTableSetting })
    const checkbox = screen.getAllByRole('checkbox')[0]
    fireEvent.click(checkbox)
    // une action de mise à jour ou d'ajout est déclenchée
    expect(onChangeTableSettings.mock.calls.length + addNewTableSetting.mock.calls.length).toBeGreaterThan(0)
  })

  it('gère une table non cochée', async () => {
    renderTable({ exportTableSettings: { ...tableSetting, isChecked: false } as never })
    expect(await screen.findByText('Patient')).toBeInTheDocument()
  })

  it('ne mentionne pas patient__identifier sur la table Patient', async () => {
    renderTable({ exportTable: { ...tableInfo, name: 'Patient' } })
    await screen.findAllByText('Patient')
    expect(screen.queryByText(/patient__identifier/)).not.toBeInTheDocument()
  })

  it('ne mentionne pas patient__identifier en export regroupé', async () => {
    renderTable({ exportTable: { ...tableInfo, name: 'Patient' }, oneFile: true })
    await screen.findAllByText('Patient')
    expect(screen.queryByText(/patient__identifier/)).not.toBeInTheDocument()
  })
})

describe('ExportTable - table Documents avec un compteur à 0', () => {
  const docTable: TableInfo = { ...tableInfo, name: 'note', fhirResourceName: 'DocumentReference' }
  const docSetting = { ...tableSetting, tableName: 'note' } as TableSetting
  const docFilter = {
    uuid: 'f1',
    owner: 'user-1',
    deleted: null,
    deleted_by_cascade: false,
    created_at: '',
    modified_at: '',
    fhir_resource: 'DocumentReference',
    fhir_version: '',
    query_version: '',
    name: 'Mon filtre',
    filter: 'type=xxx',
    auto_generated: false
  }

  beforeEach(() => {
    vi.mocked(getResourceType).mockReturnValue(ResourceType.DOCUMENTS)
    vi.mocked(fetchResourceCount2).mockResolvedValue(0)
  })

  afterEach(() => {
    vi.mocked(getResourceType).mockReturnValue('Patient' as ResourceType)
    vi.mocked(fetchResourceCount2).mockResolvedValue(42)
  })

  it('sans filtre : grise la case et indique que la cohorte ne contient aucun document', async () => {
    const { container } = renderTable({ exportTable: docTable, exportTableSettings: docSetting })

    expect(await screen.findByText(/Aucun document exportable pour cette cohorte/)).toBeInTheDocument()
    expect(screen.queryByText(/Le filtre sélectionné ne renvoie aucun document/)).not.toBeInTheDocument()
    expect(container.querySelector('#note_selectTable')).toBeDisabled()
  })

  it('avec filtre : laisse la case active et indique que le filtre ne renvoie aucun document', async () => {
    const { container } = renderTable({
      exportTable: docTable,
      exportTableSettings: { ...docSetting, fhirFilter: docFilter }
    })

    expect(await screen.findByText(/Le filtre sélectionné ne renvoie aucun document/)).toBeInTheDocument()
    expect(screen.queryByText(/Aucun document exportable pour cette cohorte/)).not.toBeInTheDocument()
    expect(container.querySelector('#note_selectTable')).toBeEnabled()
  })
})
