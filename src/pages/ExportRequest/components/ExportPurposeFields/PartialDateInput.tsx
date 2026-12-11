import React, { useState } from 'react'
import moment from 'moment'

import { IconButton, InputAdornment, Popover, TextField } from '@mui/material'
import CalendarTodayOutlinedIcon from '@mui/icons-material/CalendarTodayOutlined'
import { DateCalendar, LocalizationProvider } from '@mui/x-date-pickers'
import { AdapterMoment } from '@mui/x-date-pickers/AdapterMoment'
import { frFR } from '@mui/x-date-pickers/locales'

import { fromPartialIsoDate, PARTIAL_DATE_ERROR, toPartialIsoDate } from './partialDates'

type PartialDateInputProps = {
  id: string
  defaultValue: string | null
  onChange: (date: string | null) => void
  onIncomplete: (isIncomplete: boolean) => void
  error?: string
}

const ISO_PARTIAL_FORMATS = ['YYYY-MM-DD', 'YYYY-MM', 'YYYY']

/**
 * Date du projet, saisie à la précision voulue : AAAA, MM/AAAA ou JJ/MM/AAAA
 * Le calendrier propose une date au jour, la saisie au clavier reste libre
 *
 * @param defaultValue - Date ISO partielle initiale, lue au montage seulement
 * @param onChange - Appelé avec la date ISO partielle, ou null quand le champ est vide ou invalide
 * @param onIncomplete - Appelé à chaque saisie, pour que le parent bloque l'export tant que la date est invalide
 * @param error - Erreur calculée par le parent (fin avant début), affichée en l'absence d'erreur de format
 */
const PartialDateInput = ({ id, defaultValue, onChange, onIncomplete, error }: PartialDateInputProps) => {
  const [text, setText] = useState(() => fromPartialIsoDate(defaultValue))
  const [blurred, setBlurred] = useState(false)
  const [calendarAnchor, setCalendarAnchor] = useState<HTMLElement | null>(null)

  const isoDate = toPartialIsoDate(text)
  const isInvalid = text !== '' && isoDate === null
  const helperText = blurred && isInvalid ? PARTIAL_DATE_ERROR : error

  const calendarDate = isoDate ? moment(isoDate, ISO_PARTIAL_FORMATS, true) : null
  const isFullDate = isoDate?.length === 10

  const handleChange = (newText: string) => {
    const date = toPartialIsoDate(newText)
    const newIsInvalid = newText !== '' && date === null
    setText(newText)
    if (!newIsInvalid) setBlurred(false)
    onIncomplete(newIsInvalid)
    onChange(date)
  }

  return (
    <>
      <TextField
        id={id}
        variant="standard"
        placeholder="JJ/MM/AAAA"
        value={text}
        onChange={(event) => handleChange(event.target.value.trim())}
        onBlur={() => setBlurred(true)}
        error={!!helperText}
        helperText={helperText}
        slotProps={{
          htmlInput: { maxLength: 10, inputMode: 'numeric' },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                <IconButton
                  size="small"
                  aria-label="Ouvrir le calendrier"
                  onClick={(event) => setCalendarAnchor(event.currentTarget)}
                >
                  <CalendarTodayOutlinedIcon fontSize="small" color="primary" />
                </IconButton>
              </InputAdornment>
            )
          }
        }}
      />
      <Popover
        open={calendarAnchor !== null}
        anchorEl={calendarAnchor}
        onClose={() => setCalendarAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
      >
        <LocalizationProvider
          dateAdapter={AdapterMoment}
          adapterLocale="fr"
          localeText={frFR.components.MuiLocalizationProvider.defaultProps.localeText}
        >
          <DateCalendar
            value={isFullDate ? calendarDate : null}
            referenceDate={calendarDate ?? undefined}
            onChange={(date, selectionState) => {
              if (!date || selectionState !== 'finish') return
              handleChange(date.format('DD/MM/YYYY'))
              setCalendarAnchor(null)
            }}
          />
        </LocalizationProvider>
      </Popover>
    </>
  )
}

export default PartialDateInput
