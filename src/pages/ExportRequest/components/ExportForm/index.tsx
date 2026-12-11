/**
 * @fileoverview Export form component for configuring data export requests.
 * This component provides a comprehensive form interface for selecting cohorts,
 * configuring export settings, selecting tables and columns, and submitting export requests.
 */

/* eslint-disable max-statements */
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react'

import {
  Grid,
  Typography,
  TextField,
  Select,
  MenuItem,
  FormControlLabel,
  Checkbox,
  Tooltip,
  IconButton,
  Button,
  Autocomplete,
  CircularProgress
} from '@mui/material'

import InfoIcon from '@mui/icons-material/Info'
import { IndeterminateCheckBoxOutlined } from '@mui/icons-material'

import ExportTable from '../ExportTable'
import ExportPurposeFields from '../ExportPurposeFields'
import {
  EMPTY_PROJECT_DETAILS,
  isKnownPurpose,
  isPurposeComplete,
  toPrefilledProjectDetails,
  toProjectDetailsPayload
} from '../ExportPurposeFields/purposes'
import CustomAlert from 'components/ui/Alert'
import { useAppDispatch } from 'state'
import { showDialog } from 'state/warningDialog'

import { fetchExportableCohorts, fetchExportableCohort } from 'services/aphp/callApi'
import {
  fetchExportTablesRelationsInfo,
  fetchExportPurposePrefill,
  fetchExportTablesInfo,
  postExportCohort
} from 'services/aphp/serviceExportCohort'

import { Cohort } from 'types'
import { ExportProjectDetails, ExportPurpose, TableSetting, TableInfo } from 'types/export'
import { useNavigate, useSearchParams } from 'react-router'
import { sortTables } from 'pages/ExportRequest/components/exportUtils'
import { useDebounceAction } from 'hooks/useDebounceAction'
import useExportPurposeEnabled from 'hooks/exports/useExportPurposeEnabled'

import { getConfig } from 'config'

import useStyles from '../../styles'

/**
 * Enumeration of possible error states in the export form.
 */
export enum Error {
  ERROR_TABLE_LIMIT,
  ERROR_FETCH,
  NO_ERROR
}

/**
 * Type definition for table-specific error tracking.
 */
type ErrorTables = Array<{
  /** Name of the table */
  tableName: string
  /** Associated error state */
  error?: Error
}>

/** Initial state for table settings with patient table pre-selected */
const tableSettingsInitialState: TableSetting[] = [
  {
    tableName: 'Patient',
    isChecked: true,
    columns: null,
    fhirFilter: null,
    respectTableRelationships: true
  }
]

/** Initial state for error tracking with patient table having no errors */
const errorTablesInitialState: ErrorTables = [
  {
    tableName: 'Patient',
    error: Error.NO_ERROR
  }
]

/**
 * Export form component that handles the complete export request workflow.
 *
 * Features:
 * - Cohort selection (from URL parameter or dropdown)
 * - Export purpose selection, with the project details for internal research (features.exportPurpose),
 *   or the free-text motivation while the flag is off
 * - File format selection (CSV/Excel)
 * - Table selection with column filtering
 * - FHIR resource filtering
 * - Export conditions acceptance
 * - Form validation and submission
 *
 * @returns {JSX.Element} The ExportForm component
 */
const ExportForm: React.FC = () => {
  const { classes } = useStyles()
  const [errorTables, setErrorTables] = useState<ErrorTables>(errorTablesInitialState)
  const [fetchError, setFetchError] = useState<Error | null>(null)
  const [oneFile, setOneFile] = useState<boolean>(false)
  const [exportTypeFile, setExportTypeFile] = useState<'csv' | 'xlsx'>('csv')
  const [tablesSettings, setTablesSettings] = useState<TableSetting[]>(tableSettingsInitialState)
  const [exportCohort, setExportCohort] = useState<Cohort | null>(null)
  const [exportCohortList, setExportCohortList] = useState<Cohort[] | []>([])
  const [exportTableList, setExportTableList] = useState<TableInfo[] | null>(null)
  const [compatibilitiesTables, setCompatibilitiesTables] = useState<string[] | null>(null)
  const [conditions, setConditions] = useState<boolean>(false)
  const exportPurposeEnabled = useExportPurposeEnabled()
  const [motivation, setMotivation] = useState<string | null>(null)
  const [purpose, setPurpose] = useState<ExportPurpose | null>(null)
  const [projectDetails, setProjectDetails] = useState<ExportProjectDetails>(EMPTY_PROJECT_DETAILS)
  const [incompleteDates, setIncompleteDates] = useState({ start_date: false, end_date: false })
  const purposeTouched = useRef(false)
  const previousCohortUuid = useRef<string | undefined>(undefined)
  const [searchParams, setSearchParams] = useSearchParams()
  const cohortID = searchParams.get('groupId')
  const [loading, setLoading] = useState<boolean>(false)
  const [exporting, setExporting] = useState<boolean>(false)
  const [cohortListLoading, setCohortListLoading] = useState<boolean>(false)
  const navigate = useNavigate()
  const dispatch = useAppDispatch()
  const displayForm = cohortID !== null

  const limitError = errorTables.some((errorTable) => errorTable.error === Error.ERROR_TABLE_LIMIT)
  const fetchCountError = errorTables.some((errorTable) => errorTable.error === Error.ERROR_FETCH)

  const _checkExportableCohortID = useCallback(async () => {
    if (cohortID !== null) {
      const response = await fetchExportableCohort(cohortID)
      if (response.length === 0) {
        dispatch(
          showDialog({
            isOpen: true,
            message: `La cohorte sélectionnée n'existe pas. Veuillez sélectionner une autre cohorte.`,
            status: 'warning',
            onConfirm: () => navigate('/home')
          })
        )
      }
    }
  }, [cohortID, dispatch, navigate])

  const _fetchExportableCohorts = useCallback(async () => {
    try {
      setCohortListLoading(true)
      const response = await fetchExportableCohorts()
      setExportCohortList(response)
      setCohortListLoading(false)
    } catch (error) {
      console.error(error)
      setCohortListLoading(false)
    }
  }, [])

  const _fetchExportTablesInfo = useCallback(async () => {
    try {
      setLoading(true)
      const response = await fetchExportTablesInfo()
      if (Array.isArray(response)) {
        setExportTableList(sortTables(response))
      } else if (typeof response === 'object' && response !== null) {
        setExportTableList(Object.values(sortTables(response)))
      }
      setLoading(false)
    } catch (error) {
      console.error(error)
      setLoading(false)
      setFetchError(Error.ERROR_FETCH)
    }
  }, [])

  const _fetchCompatibilitiesTables = useCallback(async () => {
    const tableList = tablesSettings.filter((t) => t.isChecked).map((t) => t.tableName)
    try {
      const response = await fetchExportTablesRelationsInfo(tableList)
      setCompatibilitiesTables(response)
    } catch (e) {
      console.error(e)
      return []
    }
  }, [tablesSettings])

  useEffect(() => {
    if (fetchCountError) {
      dispatch(
        showDialog({
          isOpen: true,
          message: `Une erreur est survenue lors de la récupération du contenu des tables. Veuillez réessayer plus tard. Si le problème persiste, veuillez contacter le support: ${
            getConfig().system.mailSupport
          }.`,
          status: 'error',
          onConfirm: () => navigate('/home')
        })
      )
    }
    if (fetchError) {
      dispatch(
        showDialog({
          isOpen: true,
          message: `Une erreur est survenue lors de la récupération des tables à exporter. Veuillez réessayer ultérieurement. Si le problème persiste, veuillez contacter le support: ${
            getConfig().system.mailSupport
          }.`,
          status: 'error',
          onConfirm: () => navigate('/home')
        })
      )
    }
  }, [fetchCountError, fetchError, dispatch, navigate])

  useEffect(() => {
    _fetchExportableCohorts()
    _fetchExportTablesInfo()
    _checkExportableCohortID()
  }, [_fetchExportableCohorts, _fetchExportTablesInfo, _checkExportableCohortID])

  useEffect(() => {
    if (cohortID !== null) {
      setExportCohort(exportCohortList.find((cohort) => cohort.group_id === cohortID) ?? null)
    }
  }, [cohortID, exportCohortList])

  useEffect(() => {
    const cohortUuid = exportCohort?.uuid
    // la saisie faite pendant le chargement de la liste des cohortes est conservée
    if (previousCohortUuid.current && previousCohortUuid.current !== cohortUuid) {
      purposeTouched.current = false
      setPurpose(null)
      setProjectDetails(EMPTY_PROJECT_DETAILS)
      setIncompleteDates({ start_date: false, end_date: false })
    }
    previousCohortUuid.current = cohortUuid
    if (!cohortUuid || !exportPurposeEnabled) return
    let cancelled = false
    const prefillPurpose = async () => {
      const prefill = await fetchExportPurposePrefill(cohortUuid)
      if (cancelled || !prefill || !isKnownPurpose(prefill.purpose) || purposeTouched.current) return
      setPurpose(prefill.purpose)
      setProjectDetails(toPrefilledProjectDetails(prefill.project_details))
    }
    prefillPurpose().catch((error) => console.error(error))
    return () => {
      cancelled = true
    }
  }, [exportCohort?.uuid, exportPurposeEnabled])

  useEffect(() => {
    if (oneFile) {
      _fetchCompatibilitiesTables()
    }
  }, [oneFile, _fetchCompatibilitiesTables])

  const addNewTableSetting = useCallback(
    (newSetting: TableSetting) =>
      setTablesSettings((prev) => {
        const index = prev.findIndex((table) => table.tableName === newSetting.tableName)
        if (index === -1) return [...prev, newSetting]
        const clone = [...prev]
        clone[index] = { ...clone[index], ...newSetting }
        return clone
      }),
    []
  )

  const removeTableSetting = useCallback(
    (tableName: string) => {
      const newTableSettings = tablesSettings.filter((tableSetting) => tableSetting.tableName !== tableName)
      const newErrorTables = errorTables.filter((errorTable) => errorTable.tableName !== tableName)
      setErrorTables(newErrorTables)
      setTablesSettings(newTableSettings)
    },
    [tablesSettings, errorTables]
  )

  const onChangeTableSettings = useCallback((changes: { tableName: string; key: any; value: any }[]) => {
    setTablesSettings((prevTableSettings) => {
      let newTableSettings = [...prevTableSettings]

      changes.forEach(({ tableName, key, value }) => {
        newTableSettings = newTableSettings.map((tableSetting) => {
          if (tableSetting.tableName === tableName) {
            return {
              ...tableSetting,
              [key]: value
            }
          } else {
            return tableSetting
          }
        })
      })

      return newTableSettings
    })
  }, [])

  const tableSettingData = useCallback(
    (tableName: string) => {
      return tablesSettings.find((tableSetting) => tableSetting.tableName === tableName)
    },
    [tablesSettings]
  )

  const onChangeError = useCallback((tableName: string, errorValue: Error) => {
    setErrorTables((prev) => {
      const index = prev.findIndex((table) => table.tableName === tableName)

      if (index === -1) {
        return [...prev, { tableName, error: errorValue }]
      }
      const newEntry = [...prev]
      newEntry[index] = { tableName, error: errorValue }
      return newEntry
    })
  }, [])

  const resetSelectedTables = () => {
    setTablesSettings(tableSettingsInitialState)
    setErrorTables(errorTablesInitialState)
  }

  const handleSelectAllTables = useCallback(
    (_e: React.ChangeEvent<HTMLInputElement>, checked: boolean) => {
      if (!exportTableList) return

      if (checked) {
        const allTables: TableSetting[] = exportTableList.map((exportTable) => {
          const previous = tablesSettings.find((tableSetting) => tableSetting.tableName === exportTable.name)
          return previous
            ? { ...previous, isChecked: true }
            : {
                tableName: exportTable.name,
                isChecked: true,
                columns: null,
                fhirFilter: null,
                respectTableRelationships: true
              }
        })
        setTablesSettings(allTables)
      } else {
        setTablesSettings([
          {
            tableName: 'Patient',
            isChecked: true,
            columns: null,
            fhirFilter: null,
            respectTableRelationships: true
          }
        ])
        setErrorTables(errorTablesInitialState)
      }
    },
    [exportTableList, tablesSettings]
  )

  const handleSubmitPayload = async () => {
    const response = await postExportCohort({
      cohortId: exportCohort ?? { uuid: '' },
      ...(exportPurposeEnabled
        ? {
            purpose: purpose as ExportPurpose,
            projectDetails: toProjectDetailsPayload(purpose as ExportPurpose, projectDetails)
          }
        : { motivation: motivation ?? '' }),
      group_tables: oneFile,
      outputFormat: exportTypeFile,
      tables: tablesSettings
    })

    const error = response.status !== 201
    setExporting(false)

    dispatch(
      showDialog({
        isOpen: true,
        message: error
          ? `Votre demande d'export a echoué. Veuillez réessayer ultérieurement. Si le problème persiste, veuillez contacter le support: ${
              getConfig().system.mailSupport
            }.`
          : "Votre demande d'export a bien été prise en compte. Vous recevrez un mail de confirmation dès que votre export sera prêt.",
        status: error ? 'error' : 'success',
        onConfirm: () => navigate('/home')
      })
    )
  }

  const debouncedSubmitPayload = useDebounceAction(handleSubmitPayload, 500)

  const handleChangeMotivation = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setMotivation(e.target.value.length === 0 ? null : e.target.value)
  }

  const motivationError = motivation !== null && motivation.length < 10

  const handleChangePurpose = (newPurpose: ExportPurpose) => {
    purposeTouched.current = true
    setPurpose(newPurpose)
    // les champs de date sont démontés hors recherche interne, leur saisie partielle est perdue
    if (newPurpose !== ExportPurpose.INTERNAL_RESEARCH) setIncompleteDates({ start_date: false, end_date: false })
  }

  const handleChangeProjectDetails = (changes: Partial<ExportProjectDetails>) => {
    purposeTouched.current = true
    setProjectDetails((prev) => ({ ...prev, ...changes }))
  }

  const handleIncompleteDate = useCallback((field: 'start_date' | 'end_date', isIncomplete: boolean) => {
    setIncompleteDates((prev) => (prev[field] === isIncomplete ? prev : { ...prev, [field]: isIncomplete }))
  }, [])

  const purposeComplete = isPurposeComplete(
    purpose,
    projectDetails,
    incompleteDates.start_date || incompleteDates.end_date
  )

  const reasonComplete = exportPurposeEnabled ? purposeComplete : motivation !== null && !motivationError

  const tableListView = useMemo(() => {
    return exportTableList?.map((exportTable, index: number) => (
      <ExportTable
        key={exportTable.name + index}
        exportCohort={exportCohort}
        exportTable={exportTable}
        exportTableSettings={tableSettingData(exportTable.name)}
        setError={onChangeError}
        addNewTableSetting={addNewTableSetting}
        removeTableSetting={removeTableSetting}
        onChangeTableSettings={onChangeTableSettings}
        compatibilitiesTables={compatibilitiesTables}
        exportTypeFile={exportTypeFile}
        oneFile={oneFile}
      />
    ))
  }, [
    exportTableList,
    exportCohort,
    onChangeError,
    addNewTableSetting,
    removeTableSetting,
    tableSettingData,
    onChangeTableSettings,
    compatibilitiesTables,
    exportTypeFile,
    oneFile
  ])

  return (
    <Grid container size={12}>
      <Grid container className={classes.selectedCohortGrid}>
        <>
          {displayForm ? (
            <Grid container sx={{ alignItems: 'center' }}>
              <Typography variant="h2">Cohorte sélectionnée :&nbsp;</Typography>
              <Typography variant="h3" color="#544d4d">
                {exportCohort?.name}
              </Typography>
            </Grid>
          ) : (
            <>
              <Typography className={classes.selectedCohortTypography} variant="h2">
                Sélectionner la cohorte à exporter :
              </Typography>
              <Autocomplete
                className={classes.selectedCohortAutocomplete}
                size="small"
                options={exportCohortList}
                disabled={displayForm}
                noOptionsText="Aucune cohorte disponible"
                loading={cohortListLoading}
                getOptionLabel={(option) => {
                  return `${option.name}`
                }}
                renderInput={(params) => <TextField {...params} label="Sélectionner une cohorte" />}
                value={exportCohort}
                onChange={(_, value) => {
                  setExportCohort(value)
                  setSearchParams(`groupId=${value?.group_id}`)
                }}
              />
            </>
          )}
        </>
      </Grid>
      {displayForm && (
        <>
          {exportPurposeEnabled ? (
            <>
              <Typography style={{ color: 'black' }}>
                Pour effectuer un export de données, veuillez indiquer sa finalité, sélectionner uniquement les tables
                que vous voulez exporter et accepter les conditions de l'entrepôt de données de santé (EDS).
              </Typography>

              <ExportPurposeFields
                purpose={purpose}
                projectDetails={projectDetails}
                onChangePurpose={handleChangePurpose}
                onChangeProjectDetails={handleChangeProjectDetails}
                onIncompleteDate={handleIncompleteDate}
              />
            </>
          ) : (
            <>
              <Typography style={{ color: 'black' }}>
                Pour effectuer un export de données, veuillez renseigner un motif, sélectionner uniquement les tables
                que vous voulez exporter et accepter les conditions de l'entrepôt de données de santé (EDS). <br />
                Tous les champs sont obligatoires
              </Typography>

              <TextField
                id="motif"
                multiline
                autoFocus
                fullWidth
                minRows={3}
                maxRows={5}
                style={{ marginTop: '20px', backgroundColor: 'white' }}
                value={motivation}
                label="Motif de l'export"
                variant="outlined"
                onChange={(e) => handleChangeMotivation(e)}
                error={motivationError}
              />

              <Typography style={motivationError ? { color: 'red' } : { color: 'black' }}>
                Le motif doit comporter au moins 10 caractères
              </Typography>
            </>
          )}

          <Grid container size={12} className={classes.oneFileGrid} sx={{ alignItems: 'center' }}>
            <FormControlLabel
              control={
                <Checkbox
                  checked={oneFile}
                  onClick={() => {
                    setOneFile(!oneFile)
                    resetSelectedTables()
                  }}
                />
              }
              label={'Regrouper plusieurs tables en un seul fichier'}
            />
            <Tooltip
              title={
                <span>
                  Cette fonctionnalité permet d'intégrer, dans chaque fichier généré correspondant à une table
                  sélectionnée, les données patient et visites associées.
                </span>
              }
            >
              <InfoIcon data-testid="InfoIcon" fontSize="small" color="primary" />
            </Tooltip>
          </Grid>

          <Grid container size={12} sx={{ alignItems: 'center', flexWrap: 'nowrap' }}>
            <Grid container size={{ xs: 3 }}>
              <Typography className={classes.dialogHeader} variant="h5">
                Tables exportées
              </Typography>

              <IconButton
                size="small"
                onClick={() =>
                  window.open(
                    'https://id.pages.data.aphp.fr/isd/data-engineering/eds-central-database/latest/data_catalog/',
                    '_blank',
                    'noopener'
                  )
                }
              >
                <InfoIcon data-testid="InfoIcon" />
              </IconButton>
            </Grid>

            <Grid container className={classes.fileTypeGrid} size={{ xs: 5 }}>
              <Typography variant="h3">Type de fichier : </Typography>
              <Select
                className={classes.fileTypeSelect}
                style={{ height: 32 }}
                id="file-type-selector"
                value={exportTypeFile}
                onChange={(event) => setExportTypeFile(event.target.value as 'csv' | 'xlsx')}
              >
                <MenuItem value={'csv'}>{'Fichier csv'}</MenuItem>
                <MenuItem value={'xlsx'}>{'Fichier excel (.xlsx)'}</MenuItem>
              </Select>
            </Grid>

            {oneFile !== true && (
              <Grid size={{ xs: 4 }} container className={classes.selectAllTablesGrid}>
                <FormControlLabel
                  className={classes.selectAllTablesFormControl}
                  control={
                    <Checkbox
                      color="secondary"
                      indeterminate={
                        (exportTableList?.length !== undefined &&
                          tablesSettings.filter((tableSetting) => tableSetting.isChecked).length !==
                            exportTableList.length &&
                          tablesSettings.some((tableSetting) => tableSetting.isChecked)) ??
                        false
                      }
                      checked={
                        (exportTableList?.length !== undefined &&
                          tablesSettings.filter((tableSetting) => tableSetting.isChecked).length ===
                            exportTableList.length) ??
                        false
                      }
                      indeterminateIcon={<IndeterminateCheckBoxOutlined style={{ color: 'rgba(0,0,0,0.6)' }} />}
                      onChange={handleSelectAllTables}
                    />
                  }
                  label={
                    tablesSettings.length === exportTableList?.length ? 'Tout désélectionner' : 'Tout sélectionner'
                  }
                  labelPlacement="start"
                />
              </Grid>
            )}
          </Grid>
          {loading ? (
            <Grid container className={classes.exportTableGrid} sx={{ justifyContent: 'center' }}>
              <CircularProgress />
            </Grid>
          ) : (
            tableListView
          )}

          <Grid container gap="12px" pb="10px">
            <Typography className={classes.dialogHeader} variant="h5">
              Conditions de l'EDS
            </Typography>

            <Grid container sx={{ gap: '8px', justifyContent: 'space-between' }}>
              <Typography variant="caption" className={classes.textBody2}>
                Le niveau d’habilitation dont vous disposez dans Cohort360 vous autorise à exporter des données à
                caractère personnel conformément à la réglementation et aux règles institutionnelles d’utilisation des
                données du Système d’Information clinique de l’AP-HP. Vous êtes garant des données exportées et vous
                vous engagez à :
              </Typography>
              <Grid container>
                <Typography variant="caption" className={classes.conditionItem}>
                  N’exporter, parmi les catégories de données accessibles, que les données strictement nécessaires et
                  pertinentes au regard des objectifs de la recherche
                </Typography>

                <Typography variant="caption" className={classes.conditionItem}>
                  À stocker temporairement les données extraites sur un répertoire dont l’accès est techniquement
                  restreint aux personnes dûment habilitées et authentifiées, présentes dans les locaux du responsable
                  de la recherche.
                </Typography>

                <Typography variant="caption" className={classes.conditionItem}>
                  À ne pas utiliser du matériel ou des supports de stockage n’appartenant pas à l’AP-HP, à ne pas sortir
                  les données des locaux de l’AP-HP ou sur un support amovible emporté hors AP-HP.
                </Typography>
                <Typography variant="caption" className={classes.conditionItem}>
                  À procéder à la destruction de toutes données exportées, dès qu’il n’y a plus nécessité d’en disposer
                  dans le cadre de la recherche dans le périmètre concerné.
                </Typography>

                <Typography variant="caption" className={classes.conditionItem}>
                  À ne pas communiquer les données à des tiers non autorisés
                </Typography>

                <Typography variant="caption" className={classes.conditionItem}>
                  À informer les chefs de services des UF de Responsabilité où ont été collectées les données exportées
                </Typography>

                <Typography variant="caption" className={classes.conditionItem}>
                  À ne pas croiser les données avec tout autre jeu de données, sans autorisation auprès de la CNIL
                </Typography>
              </Grid>
              <Typography variant="caption" className={classes.textBody2}>
                Les publications relatives à des études réalisées à partir des données de l’EDS de l’AP-HP y font
                référence sous la forme de « l’Entrepôt de Données de Santé de l’Assistance Publique – Hôpitaux de Paris
                (AP-HP) » ou « AP-HP Clinical Data Warehouse » ou « Clinical Data Warehouse of Greater Paris University
                Hospitals ».
              </Typography>

              <FormControlLabel
                control={
                  <Checkbox
                    color="secondary"
                    name="conditions"
                    checked={conditions}
                    onChange={() => setConditions(!conditions)}
                  />
                }
                labelPlacement="end"
                label={
                  <Typography variant="caption" className={classes.textBody1}>
                    Je reconnais avoir lu et j'accepte les conditions ci-dessus
                  </Typography>
                }
              />
              <Button
                disabled={conditions === false || !reasonComplete || limitError || exporting}
                onClick={() => {
                  setExporting(true)
                  debouncedSubmitPayload()
                }}
              >
                Confirmer
              </Button>
            </Grid>
          </Grid>
          <Grid container sx={{ mb: '12px', justifyContent: 'flex-end' }}>
            {!exportPurposeEnabled && motivationError && (
              <CustomAlert severity="error">
                Merci d'indiquer le motif de votre demande d'export, ce motif doit contenir au moins 10 caractères.
              </CustomAlert>
            )}
            {limitError && (
              <CustomAlert severity="error">
                Merci d'indiquer des tables qui respectent la limite de lignes autorisées.
              </CustomAlert>
            )}
          </Grid>
        </>
      )}
    </Grid>
  )
}

export default ExportForm
