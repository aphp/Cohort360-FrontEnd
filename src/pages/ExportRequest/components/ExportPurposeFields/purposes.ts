import { ExecutionCondition, ExportProjectDetails, ExportPurpose } from 'types/export'

import { isPartialEndBeforeStart } from './partialDates'

export const PURPOSE_OPTIONS: { value: ExportPurpose; label: string; definition: string }[] = [
  {
    value: ExportPurpose.CARE_SUPPORT,
    label: 'Appui au soin',
    definition:
      "Export servant directement la prise en charge de patients : suivi d'une file active, préparation de consultations, identification de patients à revoir pour leur soin."
  },
  {
    value: ExportPurpose.ACTIVITY_MANAGEMENT,
    label: "Pilotage de l'activité",
    definition:
      "Export servant à organiser, évaluer ou piloter l'activité d'un service, d'un pôle ou d'un hôpital, sans visée de publication."
  },
  {
    value: ExportPurpose.INTERNAL_RESEARCH,
    label: 'Recherche interne',
    definition:
      "Recherche menée par l'équipe de soins qui prend en charge les patients concernés, à partir des données recueillies lors de cette prise en charge et pour son usage exclusif, sans autre centre partenaire. Elle vise une production de connaissance (publication, communication, thèse, mémoire)."
  }
]

export const isKnownPurpose = (purpose: string): purpose is ExportPurpose =>
  PURPOSE_OPTIONS.some((option) => option.value === purpose)

export const EXECUTION_CONDITION_OPTIONS: { value: ExecutionCondition; label: string }[] = [
  { value: ExecutionCondition.CLINICAL_RESEARCH_SUPPORT, label: 'Appui à un projet de recherche clinique' },
  { value: ExecutionCondition.DES_DISSERTATION, label: 'Mémoire DES' },
  { value: ExecutionCondition.MASTER_DISSERTATION, label: 'Mémoire M2' },
  { value: ExecutionCondition.MIDWIFE_DISSERTATION, label: 'Mémoire sage-femme' },
  { value: ExecutionCondition.RESEARCH_PROJECT, label: 'Projet de recherche' },
  { value: ExecutionCondition.SCIENCE_THESIS, label: 'Thèse de sciences' },
  { value: ExecutionCondition.RESIDENT_THESIS, label: "Thèse d'interne" },
  { value: ExecutionCondition.OTHER, label: 'Autre' }
]

export const EXECUTION_CONDITIONS_WITH_DETAILS = [
  ExecutionCondition.CLINICAL_RESEARCH_SUPPORT,
  ExecutionCondition.OTHER
]

export const needsExecutionConditionDetails = (condition: ExecutionCondition | null) =>
  condition !== null && EXECUTION_CONDITIONS_WITH_DETAILS.includes(condition)

const isKnownExecutionCondition = (condition: string | null): condition is ExecutionCondition =>
  EXECUTION_CONDITION_OPTIONS.some((option) => option.value === condition)

export const PROJECT_FIELD_TOOLTIPS = {
  project_leader: '',
  start_date: '',
  end_date: '',
  description: ''
}

export const INTERNAL_RESEARCH_CNIL_URL = ''

export const EMPTY_PROJECT_DETAILS: ExportProjectDetails = {
  title: '',
  project_leader: '',
  start_date: null,
  end_date: null,
  description: '',
  execution_condition: null,
  execution_condition_details: null
}

export const toPrefilledProjectDetails = (details: ExportProjectDetails | null): ExportProjectDetails => {
  if (!details) return EMPTY_PROJECT_DETAILS
  const condition = isKnownExecutionCondition(details.execution_condition) ? details.execution_condition : null
  return {
    title: details.title ?? '',
    project_leader: details.project_leader ?? '',
    start_date: details.start_date || null,
    end_date: details.end_date || null,
    description: details.description ?? '',
    execution_condition: condition,
    execution_condition_details: needsExecutionConditionDetails(condition) ? details.execution_condition_details : null
  }
}

export const isPurposeComplete = (
  purpose: ExportPurpose | null,
  projectDetails: ExportProjectDetails,
  hasIncompleteDate: boolean
) => {
  if (purpose === null) return false
  if (purpose !== ExportPurpose.INTERNAL_RESEARCH) return true
  const condition = projectDetails.execution_condition
  return (
    projectDetails.title.trim().length >= 3 &&
    projectDetails.project_leader.trim().length >= 3 &&
    projectDetails.start_date !== null &&
    projectDetails.end_date !== null &&
    !hasIncompleteDate &&
    !isPartialEndBeforeStart(projectDetails.start_date, projectDetails.end_date) &&
    projectDetails.description.trim() !== '' &&
    condition !== null &&
    (!needsExecutionConditionDetails(condition) ||
      (projectDetails.execution_condition_details ?? '').trim().length >= 3)
  )
}

export const toProjectDetailsPayload = (purpose: ExportPurpose, projectDetails: ExportProjectDetails) =>
  purpose === ExportPurpose.INTERNAL_RESEARCH
    ? {
        ...projectDetails,
        title: projectDetails.title.trim(),
        project_leader: projectDetails.project_leader.trim(),
        description: projectDetails.description.trim(),
        execution_condition_details: needsExecutionConditionDetails(projectDetails.execution_condition)
          ? (projectDetails.execution_condition_details ?? '').trim()
          : null
      }
    : null
