import { useEffect, useSyncExternalStore } from 'react'
import { ensureDocTypesLoaded, getDocTypesStatus, subscribeDocTypes } from 'services/aphp/serviceDocTypes'
import { getAllDocTypes } from 'utils/docTypesHelper'

/**
 * Référentiel des types de documents pour un composant qui l'affiche : lance le chargement s'il n'est pas
 * en mémoire (sans bloquer le reste de l'application) et rafraîchit le composant quand il arrive
 */
const useDocTypes = () => {
  const status = useSyncExternalStore(subscribeDocTypes, getDocTypesStatus)

  useEffect(() => {
    // l'erreur éventuelle est déjà tracée et exposée par le status
    if (status === 'idle') ensureDocTypesLoaded().catch(() => undefined)
  }, [status])

  return { status, docTypes: getAllDocTypes() }
}

export default useDocTypes
