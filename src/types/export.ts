import { JobStatus } from 'types'
import { OrderBy } from './searchCriterias'

export type TableSetting = {
  tableName: string
  isChecked: boolean | null
  columns: string[] | null
  fhirFilter: {
    uuid: string
    owner: string
    deleted: boolean | null
    deleted_by_cascade: boolean
    created_at: string
    modified_at: string
    fhir_resource: string
    fhir_version: string
    query_version: string
    name: string
    filter: string
    auto_generated: boolean
  } | null
  respectTableRelationships: boolean
  pivotMergeColumns?: string[]
  pivotMergeIds?: string[]
}

export type TableInfo = {
  columns: string[]
  fhirResourceName: string
  isFhirStandard: boolean
  isOmopStandard: boolean
  name: string
}

export type ExportList = {
  uuid: string
  cohort_id: string | null
  cohort_name: string | null
  created_at: string | null
  modified_at: string | null
  files_generated_at: string | null
  output_format: 'csv' | 'xlsx' | 'hive' | null
  owner: string | null
  patients_count: number | null
  request_job_status: JobStatus | null
  target_datalab: string | null
  target_name: string | null
}

export type FetchExportArgs = {
  input: string
  orderBy: OrderBy
  page: number
}

export type ExportCallbacks = {
  onDownload: (id: string, name: string, output_format: string) => void
  onRetry: (id: string) => void
}

export enum ExportPurpose {
  CARE_SUPPORT = 'care_support',
  ACTIVITY_MANAGEMENT = 'activity_management',
  INTERNAL_RESEARCH = 'internal_research',
  MULTICENTER_RESEARCH = 'multicenter_research'
}

export type ExportProjectDetails = {
  title: string
  project_leader: string
  start_date: string | null
  end_date: string | null
}

export type ExportPurposePrefill = {
  purpose: ExportPurpose
  project_details: ExportProjectDetails | null
}
