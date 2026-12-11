import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter, useNavigate } from 'react-router'

const dispatch = vi.fn()
vi.mock('state', () => ({ useAppDispatch: () => dispatch }))
vi.mock('state/warningDialog', () => ({ showDialog: vi.fn((p) => ({ type: 'show', payload: p })) }))

const fetchExportableCohorts = vi.fn(async (..._a: any[]) => [])
const fetchExportableCohort = vi.fn(async (..._a: any[]) => [{ uuid: 'c1', group_id: 'g1', name: 'Cohorte' }])
vi.mock('services/aphp/callApi', () => ({
  fetchExportableCohorts: (...a: any[]) => fetchExportableCohorts(...a),
  fetchExportableCohort: (...a: any[]) => fetchExportableCohort(...a)
}))

const fetchExportTablesInfo = vi.fn(async (..._a: any[]) => [
  { name: 'person', columns: [], fhirResourceName: 'Patient', isFhirStandard: true, isOmopStandard: false }
])
const fetchExportPurposePrefill = vi.fn(async (..._a: any[]): Promise<any> => null)
const postExportCohort = vi.fn(async (..._a: any[]) => ({ status: 201, data: {} }))
vi.mock('services/aphp/serviceExportCohort', () => ({
  fetchExportTablesInfo: (...a: any[]) => fetchExportTablesInfo(...a),
  fetchExportTablesRelationsInfo: vi.fn(async () => []),
  fetchExportPurposePrefill: (...a: any[]) => fetchExportPurposePrefill(...a),
  postExportCohort: (...a: any[]) => postExportCohort(...a)
}))

const getUsers = vi.fn(async (..._a: any[]): Promise<any> => ({ users: [], total: 0 }))
vi.mock('services/aphp/serviceUsers', () => ({ getUsers: (...a: any[]) => getUsers(...a) }))

let exportPurposeEnabled = true
vi.mock('hooks/exports/useExportPurposeEnabled', () => ({ default: () => exportPurposeEnabled }))

vi.mock('pages/ExportRequest/components/exportUtils', () => ({
  sortTables: (t: unknown[]) => t
}))

// On isole ExportForm de son enfant ExportTable
vi.mock('../ExportTable', () => ({ default: () => <div data-testid="export-table" /> }))
vi.mock('pages/ExportRequest/components/ExportTable', () => ({ default: () => <div data-testid="export-table" /> }))

import ExportForm from 'pages/ExportRequest/components/ExportForm'

const renderForm = (initialEntry = '/export') =>
  render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <ExportForm />
    </MemoryRouter>
  )

const flushPromises = () => act(async () => {})

beforeEach(() => {
  vi.clearAllMocks()
  exportPurposeEnabled = true
  fetchExportPurposePrefill.mockReset()
  fetchExportPurposePrefill.mockResolvedValue(null)
  getUsers.mockReset()
  getUsers.mockResolvedValue({ users: [], total: 0 })
  fetchExportableCohorts.mockReset()
  fetchExportableCohorts.mockResolvedValue([])
})

describe('ExportForm', () => {
  it('charge la liste des cohortes exportables au montage (sans groupId)', async () => {
    renderForm('/export')
    await waitFor(() => {
      expect(fetchExportableCohorts).toHaveBeenCalled()
    })
  })

  it('charge la liste des tables d’export au montage', async () => {
    renderForm('/export')
    await waitFor(() => {
      expect(fetchExportTablesInfo).toHaveBeenCalled()
    })
  })

  it('vérifie l’existence de la cohorte quand groupId est présent', async () => {
    renderForm('/export?groupId=g1')
    await waitFor(() => {
      expect(fetchExportableCohort).toHaveBeenCalledWith('g1')
    })
  })

  it('gère une erreur de chargement des tables sans planter', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    fetchExportTablesInfo.mockRejectedValueOnce(new Error('boom'))
    renderForm('/export')
    await waitFor(() => {
      expect(errorSpy).toHaveBeenCalled()
    })
    errorSpy.mockRestore()
  })

  it('affiche un avertissement si la cohorte n’existe pas', async () => {
    fetchExportableCohort.mockResolvedValueOnce([])
    renderForm('/export?groupId=inexistant')
    await waitFor(() => {
      expect(dispatch).toHaveBeenCalled()
    })
  })
})

const PREFILLED_PROJECT = {
  title: 'Projet X',
  project_leader: 'Jeanne Martin',
  start_date: '2026-03',
  end_date: '2027',
  description: 'Étude des infections de prothèse',
  execution_condition: 'des_dissertation',
  execution_condition_details: null
}

const choosePurpose = (purposeSelect: HTMLElement, label: string) => {
  fireEvent.mouseDown(purposeSelect)
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: new RegExp(`^${label}`) }))
}

const typeIn = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

const conditionSelect = () => screen.getByRole('combobox', { name: /Condition d'exécution/ })

const chooseCondition = (label: string) => {
  fireEvent.mouseDown(conditionSelect())
  fireEvent.click(within(screen.getByRole('listbox')).getByRole('option', { name: label }))
}

// Remplit tout le projet de recherche, avec une condition sans précision
const fillProject = () => {
  typeIn(/Titre, acronyme/, 'Projet X')
  typeIn(/Porteur du projet/, 'Jeanne Martin')
  typeIn(/Date de début du projet/, '03/2026')
  typeIn(/Date de fin du projet/, '2027')
  typeIn(/Description de la recherche/, 'Étude des infections de prothèse')
  chooseCondition('Mémoire DES')
}

describe('ExportForm, finalité de l’export', () => {
  const cohort = { uuid: 'c1', group_id: 'g1', name: 'Cohorte' }

  const renderCohortForm = async () => {
    fetchExportableCohorts.mockResolvedValue([cohort] as never)
    renderForm('/export?groupId=g1')
    return await screen.findByRole('combobox', { name: /Finalité de l'export/ })
  }

  const confirmButton = () => screen.getByRole('button', { name: 'Confirmer' })
  const acceptConditions = () => fireEvent.click(screen.getByRole('checkbox', { name: /Je reconnais avoir lu/ }))

  it('remplace le motif par la finalité, sans valeur présélectionnée', async () => {
    const purposeSelect = await renderCohortForm()
    expect(screen.queryByLabelText(/Motif de l'export/)).not.toBeInTheDocument()
    expect(purposeSelect).not.toHaveTextContent(/Appui|Pilotage|Recherche/)

    fireEvent.mouseDown(purposeSelect)
    const options = within(screen.getByRole('listbox')).getAllByRole('option')
    expect(options).toHaveLength(3)
    expect(options[0]).toHaveTextContent(/Appui au soin.*prise en charge de patients/)
  })

  it('bloque l’export tant qu’aucune finalité n’est choisie', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    expect(confirmButton()).toBeDisabled()

    choosePurpose(purposeSelect, 'Appui au soin')
    expect(confirmButton()).toBeEnabled()
    expect(screen.queryByLabelText(/Porteur du projet/)).not.toBeInTheDocument()
  })

  it('affiche le projet de recherche jusqu’à la condition d’exécution, sans protocole', async () => {
    const purposeSelect = await renderCohortForm()
    choosePurpose(purposeSelect, 'Recherche interne')

    expect(screen.getByText(/Une recherche est dite interne si elle remplit trois conditions/)).toBeInTheDocument()
    expect(screen.getByText('Consulter la définition de la CNIL')).toBeInTheDocument()
    expect(screen.getByText('Votre projet de recherche')).toBeInTheDocument()
    expect(screen.getByLabelText(/Titre, acronyme ou identifiant du projet/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Porteur du projet/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Date de début du projet/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Date de fin du projet/)).toBeInTheDocument()
    expect(screen.getByLabelText(/Description de la recherche/)).toBeInTheDocument()
    expect(conditionSelect()).toBeInTheDocument()
    expect(screen.queryByText(/protocole de recherche/)).not.toBeInTheDocument()
    expect(screen.queryByLabelText(/Précision de la condition/)).not.toBeInTheDocument()
  })

  it('demande tout le projet en recherche interne, et le garde au changement de finalité', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    expect(confirmButton()).toBeDisabled()

    fillProject()
    typeIn(/Description de la recherche/, '   ')
    expect(confirmButton()).toBeDisabled()
    typeIn(/Description de la recherche/, 'Étude des infections de prothèse')
    expect(confirmButton()).toBeEnabled()

    choosePurpose(purposeSelect, "Pilotage de l'activité")
    expect(screen.queryByLabelText(/Titre, acronyme/)).not.toBeInTheDocument()
    choosePurpose(purposeSelect, 'Recherche interne')
    expect(screen.getByLabelText(/Titre, acronyme/)).toHaveValue('Projet X')
    expect(screen.getByLabelText(/Porteur du projet/)).toHaveValue('Jeanne Martin')
    expect(screen.getByLabelText(/Date de début du projet/)).toHaveValue('03/2026')
    expect(conditionSelect()).toHaveTextContent('Mémoire DES')
  })

  it.each(['Autre', 'Appui à un projet de recherche clinique'])(
    'demande une précision pour la condition « %s »',
    async (condition) => {
      const purposeSelect = await renderCohortForm()
      acceptConditions()
      choosePurpose(purposeSelect, 'Recherche interne')
      fillProject()
      chooseCondition(condition)
      expect(confirmButton()).toBeDisabled()

      typeIn(/Précision de la condition d'exécution/, 'Stage')
      expect(confirmButton()).toBeEnabled()
    }
  )

  it('ouvre le calendrier sur la date partielle saisie et remplit le jour choisi', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    fillProject()

    fireEvent.click(screen.getAllByRole('button', { name: 'Ouvrir le calendrier' })[0])
    const calendar = await screen.findByRole('grid')
    expect(screen.getByText(/^(mars|march) 2026$/i)).toBeInTheDocument()

    fireEvent.click(within(calendar).getByRole('gridcell', { name: '15' }))
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument())
    expect(screen.getByLabelText(/Date de début du projet/)).toHaveValue('15/03/2026')
    expect(confirmButton()).toBeEnabled()
  })

  it('suggère les autres utilisateurs comme porteur et garde le nom choisi', async () => {
    getUsers.mockResolvedValue({
      users: [{ username: 'u2', firstname: 'Jeanne', lastname: 'Martin', email: 'jeanne.martin@aphp.fr' }],
      total: 1
    })
    const purposeSelect = await renderCohortForm()
    choosePurpose(purposeSelect, 'Recherche interne')

    typeIn(/Porteur du projet/, 'mart')
    const suggestion = await screen.findByRole('option', { name: /u2 - MARTIN Jeanne/ }, { timeout: 2000 })
    // recherche faite sans l’utilisateur connecté
    expect(getUsers).toHaveBeenLastCalledWith(expect.anything(), 1, 'mart', false, true)
    expect(suggestion).toHaveTextContent('jeanne.martin@aphp.fr')

    fireEvent.click(suggestion)
    expect(screen.getByLabelText(/Porteur du projet/)).toHaveValue('u2 - MARTIN Jeanne')
  })

  it('garde un porteur saisi à la main sans compte Cohort360', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    fillProject()
    typeIn(/Porteur du projet/, 'Dr Externe')
    fireEvent.blur(screen.getByLabelText(/Porteur du projet/))

    expect(screen.getByLabelText(/Porteur du projet/)).toHaveValue('Dr Externe')
    expect(confirmButton()).toBeEnabled()
  })

  it('accepte les dates à l’année, au mois ou au jour et refuse une saisie invalide', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    fillProject()

    typeIn(/Date de début du projet/, '2026')
    typeIn(/Date de fin du projet/, '15/03/2027')
    expect(confirmButton()).toBeEnabled()

    typeIn(/Date de fin du projet/, '13/2027')
    fireEvent.blur(screen.getByLabelText(/Date de fin du projet/))
    expect(screen.getByText('Formats acceptés : AAAA, MM/AAAA ou JJ/MM/AAAA')).toBeInTheDocument()
    expect(confirmButton()).toBeDisabled()

    typeIn(/Date de fin du projet/, '2025')
    expect(screen.getByText('Fin antérieure au début')).toBeInTheDocument()
    expect(confirmButton()).toBeDisabled()
  })

  it('envoie la finalité et le projet à l’export', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    fillProject()
    typeIn(/Titre, acronyme/, ' Projet X ')
    chooseCondition('Autre')
    typeIn(/Précision de la condition d'exécution/, ' Stage ')
    fireEvent.click(confirmButton())

    await waitFor(() => expect(postExportCohort).toHaveBeenCalled(), { timeout: 2000 })
    expect(postExportCohort).toHaveBeenCalledWith(
      expect.objectContaining({
        purpose: 'internal_research',
        projectDetails: {
          title: 'Projet X',
          project_leader: 'Jeanne Martin',
          start_date: '2026-03',
          end_date: '2027',
          description: 'Étude des infections de prothèse',
          execution_condition: 'other',
          execution_condition_details: 'Stage'
        }
      })
    )
  })

  it('n’envoie pas le projet saisi quand une autre finalité est validée', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    fillProject()
    choosePurpose(purposeSelect, "Pilotage de l'activité")
    fireEvent.click(confirmButton())

    await waitFor(() => expect(postExportCohort).toHaveBeenCalled(), { timeout: 2000 })
    expect(postExportCohort).toHaveBeenCalledWith(
      expect.objectContaining({ purpose: 'activity_management', projectDetails: null })
    )
  })

  it('ne bloque pas l’export après une date laissée invalide puis un changement de finalité', async () => {
    const purposeSelect = await renderCohortForm()
    acceptConditions()
    choosePurpose(purposeSelect, 'Recherche interne')
    fillProject()
    typeIn(/Date de début du projet/, '01/06')
    expect(confirmButton()).toBeDisabled()

    choosePurpose(purposeSelect, 'Appui au soin')
    expect(confirmButton()).toBeEnabled()
  })

  it('ignore une finalité préremplie inconnue', async () => {
    fetchExportPurposePrefill.mockResolvedValueOnce({ purpose: 'autre', project_details: null })
    const purposeSelect = await renderCohortForm()
    acceptConditions()

    await waitFor(() => expect(fetchExportPurposePrefill).toHaveBeenCalled())
    await flushPromises()
    expect(confirmButton()).toBeDisabled()
    expect(purposeSelect).not.toHaveTextContent(/Appui|Pilotage|Recherche/)
  })

  it('garde la saisie faite pendant le chargement de la liste des cohortes', async () => {
    let resolveCohorts: (value: unknown) => void = () => {}
    fetchExportableCohorts.mockReturnValue(new Promise((resolve) => (resolveCohorts = resolve)) as never)
    renderForm('/export?groupId=g1')

    choosePurpose(await screen.findByRole('combobox', { name: /Finalité de l'export/ }), 'Recherche interne')
    typeIn(/Titre, acronyme/, 'Projet X')
    await act(async () => resolveCohorts([cohort]))

    await waitFor(() => expect(fetchExportPurposePrefill).toHaveBeenCalledWith('c1'))
    await flushPromises()
    expect(screen.getByLabelText(/Titre, acronyme/)).toHaveValue('Projet X')
  })

  it('préremplit la finalité et tout le projet du dernier export, dates à leur précision', async () => {
    fetchExportPurposePrefill.mockResolvedValueOnce({
      purpose: 'internal_research',
      project_details: { ...PREFILLED_PROJECT, execution_condition: 'other', execution_condition_details: 'Stage' }
    })
    const purposeSelect = await renderCohortForm()
    acceptConditions()

    expect(await screen.findByLabelText(/Titre, acronyme/)).toHaveValue('Projet X')
    expect(fetchExportPurposePrefill).toHaveBeenCalledWith('c1')
    expect(purposeSelect).toHaveTextContent('Recherche interne')
    expect(screen.getByLabelText(/Porteur du projet/)).toHaveValue('Jeanne Martin')
    expect(screen.getByLabelText(/Date de début du projet/)).toHaveValue('03/2026')
    expect(screen.getByLabelText(/Date de fin du projet/)).toHaveValue('2027')
    expect(screen.getByLabelText(/Description de la recherche/)).toHaveValue('Étude des infections de prothèse')
    expect(conditionSelect()).toHaveTextContent('Autre')
    expect(screen.getByLabelText(/Précision de la condition d'exécution/)).toHaveValue('Stage')
    expect(confirmButton()).toBeEnabled()

    typeIn(/Description de la recherche/, 'Nouvelle description')
    expect(screen.getByLabelText(/Description de la recherche/)).toHaveValue('Nouvelle description')
  })

  it('repropose une condition sans précision sans le champ de précision', async () => {
    fetchExportPurposePrefill.mockResolvedValueOnce({
      purpose: 'internal_research',
      project_details: PREFILLED_PROJECT
    })
    await renderCohortForm()

    await waitFor(() => expect(conditionSelect()).toHaveTextContent('Mémoire DES'))
    expect(screen.queryByLabelText(/Précision de la condition/)).not.toBeInTheDocument()
  })

  it('laisse vides la description et la condition d’un export antérieur à ces champs', async () => {
    fetchExportPurposePrefill.mockResolvedValueOnce({
      purpose: 'internal_research',
      project_details: { ...PREFILLED_PROJECT, description: '', execution_condition: '' }
    })
    await renderCohortForm()
    acceptConditions()

    expect(await screen.findByLabelText(/Titre, acronyme/)).toHaveValue('Projet X')
    expect(screen.getByLabelText(/Description de la recherche/)).toHaveValue('')
    expect(conditionSelect()).toHaveTextContent('Sélectionnez une condition')
    expect(confirmButton()).toBeDisabled()
  })

  it('n’écrase pas une finalité choisie avant la réponse du préremplissage', async () => {
    let resolvePrefill: (value: unknown) => void = () => {}
    fetchExportPurposePrefill.mockReturnValueOnce(new Promise((resolve) => (resolvePrefill = resolve)))
    const purposeSelect = await renderCohortForm()

    choosePurpose(purposeSelect, 'Appui au soin')
    resolvePrefill({ purpose: 'activity_management', project_details: null })

    await waitFor(() => expect(fetchExportPurposePrefill).toHaveBeenCalled())
    await flushPromises()
    expect(purposeSelect).toHaveTextContent('Appui au soin')
  })
})

describe('ExportForm, changement de cohorte', () => {
  const cohortA = { uuid: 'ca', group_id: 'ga', name: 'Cohorte A' }
  const cohortB = { uuid: 'cb', group_id: 'gb', name: 'Cohorte B' }

  const BackToCohortChoice = () => {
    const navigate = useNavigate()
    return <button onClick={() => navigate('/export')}>retour</button>
  }

  const renderWithBack = () =>
    render(
      <MemoryRouter initialEntries={['/export']}>
        <BackToCohortChoice />
        <ExportForm />
      </MemoryRouter>
    )

  const chooseCohort = async (name: string) => {
    fireEvent.mouseDown(await screen.findByRole('combobox', { name: 'Sélectionner une cohorte' }))
    fireEvent.click(await screen.findByRole('option', { name }))
  }

  it('repart d’une saisie vide pour une cohorte sans export de référence', async () => {
    fetchExportableCohorts.mockResolvedValue([cohortA, cohortB] as never)
    fetchExportPurposePrefill.mockImplementation(async (uuid: string) =>
      uuid === 'ca'
        ? { purpose: 'internal_research', project_details: { ...PREFILLED_PROJECT, title: 'Projet A' } }
        : null
    )
    renderWithBack()

    await chooseCohort('Cohorte A')
    expect(await screen.findByLabelText(/Titre, acronyme/)).toHaveValue('Projet A')

    fireEvent.click(screen.getByText('retour'))
    await chooseCohort('Cohorte B')

    await waitFor(() => expect(fetchExportPurposePrefill).toHaveBeenCalledWith('cb'))
    await flushPromises()
    expect(screen.queryByLabelText(/Titre, acronyme/)).not.toBeInTheDocument()
    const purposeSelect = screen.getByRole('combobox', { name: /Finalité de l'export/ })
    expect(purposeSelect).not.toHaveTextContent(/Recherche/)

    choosePurpose(purposeSelect, 'Recherche interne')
    expect(screen.getByLabelText(/Titre, acronyme/)).toHaveValue('')
    expect(screen.getByLabelText(/Description de la recherche/)).toHaveValue('')
  })

  it('oublie une date invalide de la cohorte précédente', async () => {
    fetchExportableCohorts.mockResolvedValue([cohortA, cohortB] as never)
    renderWithBack()

    await chooseCohort('Cohorte A')
    choosePurpose(await screen.findByRole('combobox', { name: /Finalité de l'export/ }), 'Recherche interne')
    typeIn(/Date de début du projet/, '01/06')

    fireEvent.click(screen.getByText('retour'))
    await chooseCohort('Cohorte B')
    await waitFor(() => expect(fetchExportPurposePrefill).toHaveBeenCalledWith('cb'))
    await flushPromises()

    choosePurpose(screen.getByRole('combobox', { name: /Finalité de l'export/ }), 'Recherche interne')
    fillProject()
    fireEvent.click(screen.getByRole('checkbox', { name: /Je reconnais avoir lu/ }))
    expect(screen.getByRole('button', { name: 'Confirmer' })).toBeEnabled()
  })

  it('applique le préremplissage de la nouvelle cohorte même après une saisie sur la précédente', async () => {
    fetchExportableCohorts.mockResolvedValue([cohortA, cohortB] as never)
    fetchExportPurposePrefill.mockImplementation(async (uuid: string) =>
      uuid === 'cb' ? { purpose: 'activity_management', project_details: null } : null
    )
    renderWithBack()

    await chooseCohort('Cohorte A')
    choosePurpose(await screen.findByRole('combobox', { name: /Finalité de l'export/ }), 'Appui au soin')

    fireEvent.click(screen.getByText('retour'))
    await chooseCohort('Cohorte B')

    await waitFor(() =>
      expect(screen.getByRole('combobox', { name: /Finalité de l'export/ })).toHaveTextContent("Pilotage de l'activité")
    )
  })
})

describe('ExportForm, saisie de la finalité désactivée', () => {
  const cohort = { uuid: 'c1', group_id: 'g1', name: 'Cohorte' }

  const renderMotifForm = async () => {
    exportPurposeEnabled = false
    fetchExportableCohorts.mockResolvedValue([cohort] as never)
    renderForm('/export?groupId=g1')
    return await screen.findByLabelText(/Motif de l'export/)
  }

  const confirmButton = () => screen.getByRole('button', { name: 'Confirmer' })

  it('affiche le motif de l’export à la place de la finalité, sans préremplissage', async () => {
    await renderMotifForm()
    await flushPromises()
    expect(screen.queryByRole('combobox', { name: /Finalité de l'export/ })).not.toBeInTheDocument()
    expect(fetchExportPurposePrefill).not.toHaveBeenCalled()
  })

  it('exige un motif d’au moins 10 caractères', async () => {
    const motif = await renderMotifForm()
    fireEvent.click(screen.getByRole('checkbox', { name: /Je reconnais avoir lu/ }))
    expect(confirmButton()).toBeDisabled()

    fireEvent.change(motif, { target: { value: 'court' } })
    expect(confirmButton()).toBeDisabled()
    expect(screen.getByText(/ce motif doit contenir au moins 10 caractères/)).toBeInTheDocument()

    fireEvent.change(motif, { target: { value: 'Étude de cohorte' } })
    expect(confirmButton()).toBeEnabled()
    expect(screen.queryByText(/ce motif doit contenir au moins 10 caractères/)).not.toBeInTheDocument()
  })

  it('envoie le motif sans finalité', async () => {
    const motif = await renderMotifForm()
    fireEvent.click(screen.getByRole('checkbox', { name: /Je reconnais avoir lu/ }))
    fireEvent.change(motif, { target: { value: 'Étude de cohorte' } })
    fireEvent.click(confirmButton())

    await waitFor(() => expect(postExportCohort).toHaveBeenCalled(), { timeout: 2000 })
    const payload = postExportCohort.mock.calls[0][0]
    expect(payload).toEqual(expect.objectContaining({ motivation: 'Étude de cohorte' }))
    expect(payload).not.toHaveProperty('purpose')
  })
})
