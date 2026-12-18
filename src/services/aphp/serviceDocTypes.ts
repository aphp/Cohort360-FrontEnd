import apiBackend from 'services/apiBackend'
import { DocTypesReferential, getAllDocTypes, isDocTypesLoaded, setAllDocTypes } from 'utils/docTypesHelper'

export type DocTypesStatus = 'idle' | 'loading' | 'loaded' | 'error'

let status: Exclude<DocTypesStatus, 'loaded'> = 'idle'
let pendingLoad: Promise<DocTypesReferential> | null = null
const listeners = new Set<() => void>()

const setStatus = (newStatus: Exclude<DocTypesStatus, 'loaded'>) => {
  status = newStatus
  listeners.forEach((listener) => listener())
}

export const getDocTypesStatus = (): DocTypesStatus => (isDocTypesLoaded() ? 'loaded' : status)

/**
 * Permet aux composants (hook useDocTypes) d'être notifiés quand le référentiel est chargé ou en erreur
 */
export const subscribeDocTypes = (listener: () => void) => {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * Charge le référentiel des types de documents depuis le back (seule source de la liste) et le garde en mémoire.
 * L'instance axios partagée résout les requêtes en échec avec l'erreur au lieu de la rejeter :
 * on vérifie donc la forme de la réponse avant de l'utiliser.
 */
export const loadDocTypes = async (): Promise<DocTypesReferential> => {
  const response = await apiBackend.get<DocTypesReferential>('/cohort/doc-types/')
  const data = response?.data
  if (!Array.isArray(data?.chapters) || !Array.isArray(data?.docTypes) || data.docTypes.length === 0) {
    throw new Error('Doc types request failed')
  }
  setAllDocTypes(data)
  return data
}

/**
 * Garantit que le référentiel est chargé : ne fait qu'un appel à la fois et aucun s'il est déjà en mémoire.
 * À attendre avant toute lecture du référentiel qui conditionne un résultat (filtres, export, critères),
 * pour ne jamais perdre silencieusement les chapitres parents avec un référentiel vide.
 * Rejette si le chargement échoue : un appel suivant réessaiera.
 */
export const ensureDocTypesLoaded = (): Promise<DocTypesReferential> => {
  if (isDocTypesLoaded()) return Promise.resolve(getAllDocTypes())
  if (!pendingLoad) {
    setStatus('loading')
    pendingLoad = loadDocTypes()
      .then((data) => {
        setStatus('idle') // l'état "chargé" est déduit du référentiel en mémoire
        return data
      })
      .catch((error) => {
        console.error('Erreur lors du chargement des types de documents', error)
        setStatus('error')
        throw error
      })
      .finally(() => {
        pendingLoad = null
      })
  }
  return pendingLoad
}
