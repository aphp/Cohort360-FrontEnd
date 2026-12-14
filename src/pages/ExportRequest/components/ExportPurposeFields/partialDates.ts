import moment from 'moment'

/**
 * Dates du projet de recherche, connues à l'année, au mois ou au jour :
 * saisies AAAA, MM/AAAA ou JJ/MM/AAAA, échangées avec le back en ISO partiel AAAA, AAAA-MM ou AAAA-MM-JJ
 */

export const PARTIAL_DATE_ERROR = 'Formats acceptés : AAAA, MM/AAAA ou JJ/MM/AAAA'

const TYPED_FORMATS = ['YYYY', 'MM/YYYY', 'DD/MM/YYYY']
const ISO_FORMATS: Record<string, string> = { YYYY: 'YYYY', 'MM/YYYY': 'YYYY-MM', 'DD/MM/YYYY': 'YYYY-MM-DD' }

/**
 * Convertit une date saisie en ISO partiel
 *
 * @returns La date ISO partielle, ou null si la saisie n'est pas une date existante à l'un des formats acceptés
 */
export const toPartialIsoDate = (text: string): string | null => {
  const typedFormat = TYPED_FORMATS.find((format) => format.length === text.length)
  if (!typedFormat) return null
  const date = moment(text, typedFormat, true)
  return date.isValid() && date.year() >= 1000 ? date.format(ISO_FORMATS[typedFormat]) : null
}

/**
 * Affiche une date ISO partielle telle qu'elle a été saisie : 2026-03 devient 03/2026
 */
export const fromPartialIsoDate = (isoDate: string | null): string => (isoDate ?? '').split('-').reverse().join('/')

/**
 * Compare deux dates ISO partielles à la précision de la moins précise, comme le back :
 * 2026-03 à 2026 est valide, 2026-03 à 2025 ne l'est pas
 */
export const isPartialEndBeforeStart = (startDate: string | null, endDate: string | null) => {
  if (!startDate || !endDate) return false
  const precision = Math.min(startDate.length, endDate.length)
  return endDate.slice(0, precision) < startDate.slice(0, precision)
}
