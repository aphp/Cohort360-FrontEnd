import React, { useEffect, useMemo, useRef } from 'react'
import CheckboxGroup from 'components/ui/Inputs/CheckboxGroup'
import DurationRange from 'components/ui/Inputs/DurationRange'
import { FilterByDocumentStatus, FilterKeys, Filters, genderOptions, vitalStatusesOptions } from 'types/searchCriterias'
import { Controller, ControllerRenderProps, useForm } from 'react-hook-form'
import ValueSets from 'components/ui/Inputs/ValueSets'
import CalendarRange from 'components/ui/Inputs/CalendarRange'
import ExecutiveUnits from 'components/ui/Inputs/ExecutiveUnits'
import { SourceType } from 'types/scope'
import TextInput from 'components/ui/Inputs/Text'
import MultiSelect from 'components/ui/Inputs/MultiSelect'
import useDocTypes from 'hooks/useDocTypes'
import DocTypes from 'components/ui/Inputs/DocTypes'
import { AdditionalInfo } from 'types/exploration'
import { Box, Typography } from '@mui/material'
import { isEqual } from 'lodash'
import { getConfig } from 'config'

type ExplorationFiltersProps = {
  filters: Filters
  infos: AdditionalInfo
  onChange: (filters: Filters) => void
  onError: (isError: boolean) => void
  hasChanged: (hasChange: boolean) => void
}

enum Source {
  AREM = 'AREM',
  ORBIS = 'ORBIS'
}
const biologyStatusOptions = [
  {
    id: 'validatedStatus',
    label: "N'afficher que les analyses dont les résultats ont été validés"
  }
]

const documentsStatusOptions = [
  {
    id: 'onlyPdfAvailable',
    label: "N'afficher que les documents dont les PDF sont disponibles"
  }
]

const excludeImportedDocumentsOptions = [
  {
    id: 'excludeImportedDocuments',
    label: 'Exclure les documents importés'
  }
]

const docStatusesList = [
  { id: FilterByDocumentStatus.VALIDATED, label: FilterByDocumentStatus.VALIDATED },
  { id: FilterByDocumentStatus.NOT_VALIDATED, label: FilterByDocumentStatus.NOT_VALIDATED }
]

const ExplorationFilters = ({ filters, infos, onChange, onError, hasChanged }: ExplorationFiltersProps) => {
  const aremSource = getConfig().features.condition.filters?.sources.arem
  const orbisSource = getConfig().features.condition.filters?.sources.orbis
  // Chargé en arrière-plan : le champ « Type de documents » reste désactivé tant que le référentiel n'est pas là
  const { status: docTypesStatus, docTypes } = useDocTypes()
  const {
    control,
    handleSubmit,
    reset,
    getValues,
    formState: { isSubmitting }
  } = useForm<Filters>({
    defaultValues: filters,
    mode: 'onChange',
    reValidateMode: 'onChange'
  })

  const lastSubmitted = useRef<Filters>(filters)

  // Réinitialise les valeurs et soumet dès que filters changent
  useEffect(() => {
    reset(filters)
    lastSubmitted.current = filters
    handleSubmit(onChange)()
  }, [filters, reset, handleSubmit, onChange])

  // Sur chaque changement interne, compare et soumet uniquement si ça a vraiment changé
  useEffect(() => {
    const interval = setInterval(() => {
      const currentValues = getValues()
      if (!isEqual(currentValues, lastSubmitted.current) && !isSubmitting) {
        lastSubmitted.current = currentValues
        handleSubmit(onChange)()
        hasChanged(true)
      }
    }, 300)

    return () => clearInterval(interval)
  }, [getValues, handleSubmit, onChange, hasChanged, isSubmitting])

  const sourceOptions = useMemo(
    () => [
      {
        id: aremSource ?? Source.AREM,
        label: Source.AREM
      },
      {
        id: orbisSource ?? Source.ORBIS,
        label: Source.ORBIS
      }
    ],
    [aremSource, orbisSource]
  )

  const fields: Partial<Record<FilterKeys, React.FC<{ field: ControllerRenderProps }>>> = useMemo(
    () => ({
      [FilterKeys.VALIDATED_STATUS]: ({ field }) => (
        <CheckboxGroup {...field} value={['validatedStatus']} options={biologyStatusOptions} disabled />
      ),
      [FilterKeys.ONLY_PDF_AVAILABLE]: ({ field }) => (
        <CheckboxGroup
          onChange={(newValue) => field.onChange(newValue.includes('onlyPdfAvailable'))}
          value={field.value ? ['onlyPdfAvailable'] : []}
          options={documentsStatusOptions}
        />
      ),
      [FilterKeys.EXCLUDE_IMPORTED_DOCUMENTS]: ({ field }) => (
        <CheckboxGroup
          onChange={(newValue) => field.onChange(newValue.includes('excludeImportedDocuments'))}
          value={field.value ? ['excludeImportedDocuments'] : []}
          options={excludeImportedDocumentsOptions}
        />
      ),
      [FilterKeys.GENDERS]: ({ field }) => <CheckboxGroup {...field} label="Genre :" options={genderOptions} />,
      [FilterKeys.VITAL_STATUSES]: ({ field }) => (
        <CheckboxGroup {...field} label="Statut vital :" options={vitalStatusesOptions} />
      ),
      [FilterKeys.BIRTHDATES]: ({ field }) => (
        <DurationRange {...field} label="Âge :" includeDays={!infos.deidentified} onError={onError} />
      ),
      [FilterKeys.NDA]: ({ field }) => (
        <TextInput {...field} label="NDA :" placeholder="Exemple: 6601289264,141740347" />
      ),
      [FilterKeys.IPP]: ({ field }) => (
        <TextInput {...field} label="IPP :" placeholder="Exemple: 8000000000001,8000000000002" />
      ),
      [FilterKeys.DOC_STATUSES]: ({ field }) => (
        <MultiSelect
          {...field}
          options={docStatusesList}
          label="Statut de documents :"
          placeholder="Statut de documents"
        />
      ),
      [FilterKeys.DOC_TYPES]: ({ field }) => (
        <DocTypes
          {...field}
          options={docTypes.docTypes}
          disabled={docTypesStatus !== 'loaded'}
          label={docTypesStatus === 'error' ? 'Type de documents : (indisponible)' : 'Type de documents :'}
        />
      ),
      [FilterKeys.PRESCRIPTION_TYPES]: ({ field }) =>
        field.value ? (
          <MultiSelect
            {...field}
            options={infos.prescriptionList ?? []}
            label="Type de prescriptions :"
            placeholder="Type de prescriptions"
          />
        ) : null,
      [FilterKeys.ADMINISTRATION_ROUTES]: ({ field }) =>
        field.value ? (
          <MultiSelect
            {...field}
            options={infos.administrationList ?? []}
            label="Voie d'administration :"
            placeholder="Voie d'administration"
          />
        ) : null,
      [FilterKeys.CODE]: ({ field }) => <ValueSets {...field} label="Codes :" references={infos.references ?? []} />,
      [FilterKeys.DIAGNOSTIC_TYPES]: ({ field }) =>
        field.value ? (
          <MultiSelect
            {...field}
            options={infos.diagnosticTypesList?.map((e) => ({ id: e.id, label: `${e.id} - ${e.label}` })) ?? []}
            label="Type de diagnostics :"
            placeholder="Type de diagnostics"
          />
        ) : null,
      [FilterKeys.SOURCE]: ({ field }) =>
        field.value ? <CheckboxGroup {...field} label="Source :" options={sourceOptions} /> : null,
      [FilterKeys.FORM_NAME]: ({ field }) => (
        <CheckboxGroup {...field} label="Formulaire :" options={infos.questionnaires ?? []} />
      ),
      [FilterKeys.BODYSITE]: ({ field }) => (
        <TextInput {...field} label="Parties du corps :" placeholder="Exemple: HEAD,NECK" />
      ),
      [FilterKeys.MODALITY]: ({ field }) => (
        <MultiSelect {...field} options={infos.modalities ?? []} label="Modalités :" placeholder="Modalités" />
      ),
      [FilterKeys.DURATION_RANGE]: ({ field }) => (
        <CalendarRange
          {...field}
          label={infos.sourceType === SourceType.BIOLOGY ? 'Date de prélèvement :' : 'Date :'}
          onError={onError}
        />
      ),
      [FilterKeys.VALIDATION_DATE_RANGE]: ({ field }) => (
        <Box mt="15px">
          <CalendarRange {...field} label="Date de validation :" onError={onError} />
        </Box>
      ),
      [FilterKeys.EXECUTIVE_UNITS]: ({ field }) => (
        <ExecutiveUnits
          {...field}
          label={<Typography variant="h3">Unité exécutrice :</Typography>}
          sourceType={infos.sourceType ?? SourceType.ALL}
        />
      ),
      [FilterKeys.ENCOUNTER_STATUS]: ({ field }) => (
        <MultiSelect
          {...field}
          options={infos.encounterStatusList ?? []}
          label="Statut de la visite associée :"
          placeholder="Statut de la visite associée"
        />
      )
    }),
    [infos, onError, sourceOptions, docTypes, docTypesStatus]
  )

  return (
    <>
      {Object.keys(filters)
        .filter((key) => key in fields)
        .map((key) => (
          <Controller key={key} name={key as keyof Filters} control={control} render={fields[key as keyof Filters]} />
        ))}
    </>
  )
}

export default ExplorationFilters
