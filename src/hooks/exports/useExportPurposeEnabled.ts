import { AppConfig } from 'config'
import { useContext } from 'react'
import { useAppSelector } from 'state'

// Finalité et projet à l'export : `enabled` ouvre la saisie à tous, `allowedAphCodes` aux seuls codes APH listés,
// même flag off. Flag off et liste vide, le formulaire garde le motif libre.
const useExportPurposeEnabled = () => {
  const appConfig = useContext(AppConfig)
  const aphCode = useAppSelector((state) => state.me?.userName)
  const { enabled, allowedAphCodes } = appConfig.features.exportPurpose

  return enabled || (!!aphCode && allowedAphCodes.includes(aphCode))
}

export default useExportPurposeEnabled
