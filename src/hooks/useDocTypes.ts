import { useCallback, useEffect, useSyncExternalStore } from 'react'
import { ensureDocTypesLoaded, getDocTypesStatus, subscribeDocTypes } from 'services/aphp/serviceDocTypes'
import { getAllDocTypes } from 'utils/docTypesHelper'

/**
 * Référentiel des types de documents pour un composant qui l'affiche : lance le chargement s'il n'est pas
 * en mémoire (sans bloquer le reste de l'application) et rafraîchit le composant quand il arrive
 */
const useDocTypes = () => {
  const status = useSyncExternalStore(subscribeDocTypes, getDocTypesStatus)

  const retry = useCallback(() => {
    ensureDocTypesLoaded().catch(() => undefined) // l'erreur est déjà tracée et exposée par le status
  }, [])

  useEffect(() => {
    if (status === 'idle') retry()
  }, [status, retry])

  return { status, docTypes: getAllDocTypes(), retry }
}

export default useDocTypes
