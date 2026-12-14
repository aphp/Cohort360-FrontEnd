import { describe, it, expect } from 'vitest'

import {
  EMPTY_PROJECT_DETAILS,
  EXECUTION_CONDITION_OPTIONS,
  PURPOSE_OPTIONS,
  isPurposeComplete,
  toPrefilledProjectDetails,
  toProjectDetailsPayload
} from 'pages/ExportRequest/components/ExportPurposeFields/purposes'
import {
  fromPartialIsoDate,
  isPartialEndBeforeStart,
  toPartialIsoDate
} from 'pages/ExportRequest/components/ExportPurposeFields/partialDates'
import { ExecutionCondition, ExportProjectDetails, ExportPurpose } from 'types/export'

const project: ExportProjectDetails = {
  title: 'Projet X',
  project_leader: 'Jeanne Martin',
  start_date: '2026',
  end_date: '2027-06',
  description: 'Étude des infections de prothèse',
  execution_condition: ExecutionCondition.DES_DISSERTATION,
  execution_condition_details: null
}

describe('PURPOSE_OPTIONS', () => {
  it('propose les trois finalités dans l’ordre de l’issue', () => {
    expect(PURPOSE_OPTIONS.map((option) => option.label)).toEqual([
      'Appui au soin',
      "Pilotage de l'activité",
      'Recherche interne'
    ])
    PURPOSE_OPTIONS.forEach((option) => expect(option.definition).not.toBe(''))
  })
})

describe('EXECUTION_CONDITION_OPTIONS', () => {
  it('propose les conditions d’exécution dans l’ordre de l’issue', () => {
    expect(EXECUTION_CONDITION_OPTIONS.map((option) => option.label)).toEqual([
      'Appui à un projet de recherche clinique',
      'Mémoire DES',
      'Mémoire M2',
      'Mémoire sage-femme',
      'Projet de recherche',
      'Thèse de sciences',
      "Thèse d'interne",
      'Autre'
    ])
  })
})

describe('isPurposeComplete', () => {
  it('refuse un export sans finalité', () => {
    expect(isPurposeComplete(null, project, false)).toBe(false)
  })

  it('accepte une finalité hors recherche interne sans projet', () => {
    expect(isPurposeComplete(ExportPurpose.CARE_SUPPORT, EMPTY_PROJECT_DETAILS, false)).toBe(true)
  })

  it('ignore une date incomplète hors recherche interne', () => {
    expect(isPurposeComplete(ExportPurpose.ACTIVITY_MANAGEMENT, EMPTY_PROJECT_DETAILS, true)).toBe(true)
  })

  it('accepte la recherche interne complète, dates partielles comprises', () => {
    expect(isPurposeComplete(ExportPurpose.INTERNAL_RESEARCH, project, false)).toBe(true)
  })

  it.each([
    ['titre vide', { ...project, title: '' }],
    ['porteur vide', { ...project, project_leader: '' }],
    ['titre en espaces', { ...project, title: '   ' }],
    ['porteur en espaces', { ...project, project_leader: '  ' }],
    ['titre de moins de 3 caractères', { ...project, title: ' ab ' }],
    ['porteur de moins de 3 caractères', { ...project, project_leader: 'ab' }],
    ['date de début absente', { ...project, start_date: null }],
    ['date de fin absente', { ...project, end_date: null }],
    ['description vide', { ...project, description: '' }],
    ['description en espaces', { ...project, description: '   ' }],
    ['condition absente', { ...project, execution_condition: null }],
    [
      'condition « Autre » sans précision',
      { ...project, execution_condition: ExecutionCondition.OTHER, execution_condition_details: '  ' }
    ],
    [
      'condition « Appui à un projet de recherche clinique » sans précision',
      {
        ...project,
        execution_condition: ExecutionCondition.CLINICAL_RESEARCH_SUPPORT,
        execution_condition_details: null
      }
    ],
    [
      'précision de moins de 3 caractères',
      { ...project, execution_condition: ExecutionCondition.OTHER, execution_condition_details: 'ab' }
    ]
  ])('refuse la recherche interne avec %s', (_, details) => {
    expect(isPurposeComplete(ExportPurpose.INTERNAL_RESEARCH, details, false)).toBe(false)
  })

  it('accepte une condition avec précision quand elle est renseignée', () => {
    const details = { ...project, execution_condition: ExecutionCondition.OTHER, execution_condition_details: 'Stage' }
    expect(isPurposeComplete(ExportPurpose.INTERNAL_RESEARCH, details, false)).toBe(true)
  })

  it('refuse une date de fin antérieure à la date de début, à la précision la moins fine', () => {
    expect(
      isPurposeComplete(ExportPurpose.INTERNAL_RESEARCH, { ...project, start_date: '2026-06', end_date: '2025' }, false)
    ).toBe(false)
    expect(
      isPurposeComplete(ExportPurpose.INTERNAL_RESEARCH, { ...project, start_date: '2026-06', end_date: '2026' }, false)
    ).toBe(true)
  })

  it('refuse une date en cours de saisie', () => {
    expect(isPurposeComplete(ExportPurpose.INTERNAL_RESEARCH, project, true)).toBe(false)
  })
})

describe('toProjectDetailsPayload', () => {
  it('envoie le projet nettoyé des espaces en recherche interne', () => {
    const details = {
      ...project,
      title: '  Projet X ',
      project_leader: ' Jeanne Martin',
      description: ' Étude ',
      execution_condition: ExecutionCondition.OTHER,
      execution_condition_details: ' Stage '
    }
    expect(toProjectDetailsPayload(ExportPurpose.INTERNAL_RESEARCH, details)).toEqual({
      title: 'Projet X',
      project_leader: 'Jeanne Martin',
      start_date: '2026',
      end_date: '2027-06',
      description: 'Étude',
      execution_condition: 'other',
      execution_condition_details: 'Stage'
    })
  })

  it('n’envoie pas la précision saisie pour une condition qui n’en demande pas', () => {
    const details = { ...project, execution_condition_details: 'Stage' }
    expect(toProjectDetailsPayload(ExportPurpose.INTERNAL_RESEARCH, details)?.execution_condition_details).toBeNull()
  })

  it('n’envoie aucun projet pour les autres finalités, même saisi auparavant', () => {
    expect(toProjectDetailsPayload(ExportPurpose.ACTIVITY_MANAGEMENT, project)).toBeNull()
  })
})

describe('toPrefilledProjectDetails', () => {
  it('reprend tous les champs de l’export de référence', () => {
    const details = { ...project, execution_condition: ExecutionCondition.OTHER, execution_condition_details: 'Stage' }
    expect(toPrefilledProjectDetails(details)).toEqual(details)
  })

  it('laisse vides la description et la condition d’un export antérieur à ces champs', () => {
    const oldDetails = { ...project, description: '', execution_condition: '' as ExecutionCondition }
    expect(toPrefilledProjectDetails(oldDetails)).toEqual({ ...project, description: '', execution_condition: null })
  })

  it('part d’un projet vide sans export de référence', () => {
    expect(toPrefilledProjectDetails(null)).toEqual(EMPTY_PROJECT_DETAILS)
  })
})

describe('dates partielles', () => {
  it.each([
    ['2026', '2026'],
    ['03/2026', '2026-03'],
    ['15/03/2026', '2026-03-15']
  ])('convertit %s en %s et le réaffiche tel quel', (typed, iso) => {
    expect(toPartialIsoDate(typed)).toBe(iso)
    expect(fromPartialIsoDate(iso)).toBe(typed)
  })

  it.each(['', '202', '13/2026', '31/02/2026', '3/2026', '2026-03', '0000', '15/03/26'])('refuse « %s »', (typed) => {
    expect(toPartialIsoDate(typed)).toBeNull()
  })

  it('compare les dates à la précision la moins fine', () => {
    expect(isPartialEndBeforeStart('2026-03', '2026')).toBe(false)
    expect(isPartialEndBeforeStart('2026-03', '2026-02-28')).toBe(true)
    expect(isPartialEndBeforeStart('2026', null)).toBe(false)
  })
})
