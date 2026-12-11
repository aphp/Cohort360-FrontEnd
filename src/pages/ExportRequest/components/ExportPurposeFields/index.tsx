import React, { ReactNode } from 'react'

import { Box, Button, Grid, Link, MenuItem, TextField, Tooltip, Typography } from '@mui/material'
import InfoIcon from '@mui/icons-material/Info'
import OpenInNewIcon from '@mui/icons-material/OpenInNew'

import { ExecutionCondition, ExportProjectDetails, ExportPurpose } from 'types/export'
import { DATE_ERROR_MESSAGES } from 'utils/dates'

import PartialDateInput from './PartialDateInput'
import ProjectLeaderField from './ProjectLeaderField'
import { isPartialEndBeforeStart } from './partialDates'
import {
  EXECUTION_CONDITION_OPTIONS,
  INTERNAL_RESEARCH_CNIL_URL,
  needsExecutionConditionDetails,
  PROJECT_FIELD_TOOLTIPS,
  PURPOSE_OPTIONS
} from './purposes'

import useStyles from '../../styles'

type DateField = 'start_date' | 'end_date'

type ExportPurposeFieldsProps = {
  purpose: ExportPurpose | null
  projectDetails: ExportProjectDetails
  onChangePurpose: (purpose: ExportPurpose) => void
  onChangeProjectDetails: (changes: Partial<ExportProjectDetails>) => void
  onIncompleteDate: (field: DateField, isIncomplete: boolean) => void
}

type FieldLabelProps = {
  id: string
  htmlFor?: string
  label: string
  required?: boolean
  tooltip?: string
}

const PROJECT_TEXT_MAX_LENGTH = 255

const FieldLabel = ({ id, htmlFor, label, required = false, tooltip }: FieldLabelProps) => {
  const { classes } = useStyles()
  return (
    <Grid container className={classes.fieldLabelGrid}>
      <Typography id={id} component="label" htmlFor={htmlFor} color="text.secondary">
        {label}
        {required && '*'}
      </Typography>
      {tooltip !== undefined && (
        <Tooltip title={tooltip}>
          <InfoIcon data-testid="InfoIcon" fontSize="small" color="primary" />
        </Tooltip>
      )}
    </Grid>
  )
}

const InternalResearchDefinition = () => {
  const { classes } = useStyles()
  return (
    <Grid container className={classes.cnilDefinitionGrid}>
      <InfoIcon color="primary" fontSize="small" className={classes.cnilDefinitionIcon} />
      <Typography className={classes.cnilDefinitionText}>
        <strong>Une recherche est dite interne si elle remplit trois conditions</strong> : elle porte sur des données
        recueillies pour le suivi individuel des patients (article 44.1 de la loi Informatique et Libertés), elle est
        conduite par les personnels qui assurent ce suivi (équipe de soins au sens de l'article L. 1110-12 du code de la
        santé publique), et elle est réservée à leur usage exclusif.
        <br />
        Toutes les personnes qui participent à la prise en charge font partie de l'équipe de soins. Exemple : un
        infectiologue et un orthopédiste qui mènent ensemble une recherche sur les infections de prothèse.
      </Typography>
      <Box>
        <Button
          variant="outlined"
          size="small"
          component="a"
          href={INTERNAL_RESEARCH_CNIL_URL || undefined}
          target="_blank"
          rel="noopener noreferrer"
          endIcon={<OpenInNewIcon className={classes.cnilDefinitionButtonIcon} />}
          className={classes.cnilDefinitionButton}
        >
          Consulter la définition de la CNIL
        </Button>
      </Box>
    </Grid>
  )
}

const ExportPurposeFields = ({
  purpose,
  projectDetails,
  onChangePurpose,
  onChangeProjectDetails,
  onIncompleteDate
}: ExportPurposeFieldsProps) => {
  const { classes } = useStyles()
  const selectedOption = PURPOSE_OPTIONS.find((option) => option.value === purpose)
  const isInternalResearch = purpose === ExportPurpose.INTERNAL_RESEARCH
  const endBeforeStart = isPartialEndBeforeStart(projectDetails.start_date, projectDetails.end_date)
  const selectedCondition = EXECUTION_CONDITION_OPTIONS.find(
    (option) => option.value === projectDetails.execution_condition
  )

  const dateField = (field: DateField, label: string, error?: string): ReactNode => (
    <Grid container className={classes.projectDateGrid}>
      <FieldLabel
        id={`export-project-${field}-label`}
        htmlFor={`export-project-${field}`}
        label={label}
        required
        tooltip={PROJECT_FIELD_TOOLTIPS[field]}
      />
      <PartialDateInput
        id={`export-project-${field}`}
        defaultValue={projectDetails[field]}
        onChange={(date) => onChangeProjectDetails(field === 'start_date' ? { start_date: date } : { end_date: date })}
        onIncomplete={(isIncomplete) => onIncompleteDate(field, isIncomplete)}
        error={error}
      />
    </Grid>
  )

  return (
    <Grid container size={12} direction="column" gap="16px" className={classes.purposeFieldsGrid}>
      <Grid size={{ xs: 12, md: 8 }}>
        <TextField
          id="export-purpose"
          select
          required
          fullWidth
          label="Finalité de l'export"
          value={purpose ?? ''}
          onChange={(event) => onChangePurpose(event.target.value as ExportPurpose)}
          helperText={isInternalResearch ? undefined : selectedOption?.definition}
          className={classes.whiteField}
          slotProps={{
            select: {
              renderValue: () => selectedOption?.label,
              MenuProps: { slotProps: { paper: { className: classes.purposeMenuPaper } } }
            },
            formHelperText: { className: classes.purposeHelperText }
          }}
        >
          {PURPOSE_OPTIONS.map((option) => (
            <MenuItem key={option.value} value={option.value} className={classes.purposeMenuItem}>
              <Typography>{option.label}</Typography>
              <Typography variant="caption" color="text.secondary">
                {option.definition}
              </Typography>
            </MenuItem>
          ))}
        </TextField>
      </Grid>

      {isInternalResearch && (
        <>
          <InternalResearchDefinition />

          <Grid container direction="column" gap="16px" className={classes.researchProjectGrid}>
            <Typography variant="h3" className={classes.researchProjectTitle}>
              Votre projet de recherche
            </Typography>
            <Typography variant="body2" color="text.secondary">
              Si vous avez déjà complété les informations concernant votre projet de recherche, elles seront
              pré-remplies à chaque export basé sur la même requête.
              <br />
              Si vous avez déjà renseigné votre projet de recherche lors d'un export basé sur une autre requête, vous
              pouvez directement sélectionner ce projet.
            </Typography>

            <Grid container spacing={2} className={classes.projectTitleRow}>
              <Grid size={{ xs: 12, md: 8 }}>
                <FieldLabel
                  id="export-project-title-label"
                  htmlFor="export-project-title"
                  label="Titre, acronyme ou identifiant du projet "
                  required
                />
                <TextField
                  id="export-project-title"
                  fullWidth
                  value={projectDetails.title}
                  onChange={(event) => onChangeProjectDetails({ title: event.target.value })}
                  slotProps={{ htmlInput: { maxLength: PROJECT_TEXT_MAX_LENGTH } }}
                  className={classes.whiteField}
                />
              </Grid>
              <Grid size={{ xs: 12, md: 4 }} className={classes.existingProjectGrid}>
                {/* TODO : la sélection d'un projet existant n'est pas encore disponible */}
                <Link component="button" type="button" className={classes.existingProjectLink}>
                  Choisir un projet existant
                </Link>
              </Grid>
            </Grid>

            <Grid size={{ xs: 12, md: 8 }}>
              <FieldLabel
                id="export-project-leader-label"
                htmlFor="export-project-leader"
                label="Porteur du projet"
                required
                tooltip={PROJECT_FIELD_TOOLTIPS.project_leader}
              />
              <ProjectLeaderField
                id="export-project-leader"
                value={projectDetails.project_leader}
                maxLength={PROJECT_TEXT_MAX_LENGTH}
                onChange={(projectLeader) => onChangeProjectDetails({ project_leader: projectLeader })}
              />
            </Grid>

            <Grid container>
              <Grid size={{ xs: 12, md: 4 }}>{dateField('start_date', 'Date de début du projet')}</Grid>
              <Grid size={{ xs: 12, md: 4 }}>
                {dateField(
                  'end_date',
                  'Date de fin du projet',
                  endBeforeStart ? DATE_ERROR_MESSAGES.endBeforeStart : undefined
                )}
              </Grid>
            </Grid>

            <Grid size={12}>
              <FieldLabel
                id="export-project-description-label"
                htmlFor="export-project-description"
                label="Description de la recherche"
                required
                tooltip={PROJECT_FIELD_TOOLTIPS.description}
              />
              <TextField
                id="export-project-description"
                fullWidth
                multiline
                minRows={4}
                value={projectDetails.description}
                onChange={(event) => onChangeProjectDetails({ description: event.target.value })}
                className={classes.whiteField}
              />
            </Grid>

            <Grid size={{ xs: 12, md: 8 }}>
              <FieldLabel id="export-project-execution-condition-label" label="Condition d'exécution" required />
              <TextField
                id="export-project-execution-condition"
                select
                fullWidth
                value={projectDetails.execution_condition ?? ''}
                onChange={(event) =>
                  onChangeProjectDetails({ execution_condition: event.target.value as ExecutionCondition })
                }
                className={classes.whiteField}
                slotProps={{
                  select: {
                    labelId: 'export-project-execution-condition-label',
                    displayEmpty: true,
                    renderValue: () =>
                      selectedCondition?.label ?? (
                        <Typography color="text.secondary">Sélectionnez une condition</Typography>
                      )
                  }
                }}
              >
                {EXECUTION_CONDITION_OPTIONS.map((option) => (
                  <MenuItem key={option.value} value={option.value}>
                    {option.label}
                  </MenuItem>
                ))}
              </TextField>
            </Grid>

            {needsExecutionConditionDetails(projectDetails.execution_condition) && (
              <Grid size={{ xs: 12, md: 8 }}>
                <FieldLabel
                  id="export-project-execution-condition-details-label"
                  htmlFor="export-project-execution-condition-details"
                  label="Précision de la condition d'exécution"
                  required
                />
                <TextField
                  id="export-project-execution-condition-details"
                  fullWidth
                  multiline
                  minRows={4}
                  value={projectDetails.execution_condition_details ?? ''}
                  onChange={(event) => onChangeProjectDetails({ execution_condition_details: event.target.value })}
                  slotProps={{ htmlInput: { maxLength: PROJECT_TEXT_MAX_LENGTH } }}
                  className={classes.whiteField}
                />
              </Grid>
            )}
          </Grid>
        </>
      )}
    </Grid>
  )
}

export default ExportPurposeFields
