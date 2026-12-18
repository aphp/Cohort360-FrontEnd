import type { DocTypesReferential } from 'utils/docTypesHelper'

// Extrait du référentiel servi par le back (GET /cohort/doc-types/), chargé pour tous les tests dans setup.ts
export const docTypesFixture: DocTypesReferential = {
  chapters: [
    { code: 'CR-AUTRE', display: 'Comptes Rendus Autres' },
    { code: 'CR-CONS', display: 'Comptes Rendus Consultation' },
    { code: 'CR-EXAM', display: 'Comptes Rendus Examens' },
    { code: 'CRH', display: 'Comptes Rendus Hospitalisation' },
    { code: 'LT', display: 'Lettres' },
    { code: 'ORDO', display: 'Ordonnances' }
  ],
  docTypes: [
    { type: 'Comptes Rendus Autres', code: 'CR-BILFONC', label: 'CR Bilan fonctionnel' },
    { type: 'Comptes Rendus Autres', code: 'CR-DIALY', label: 'CR Dialyse' },
    { type: 'Comptes Rendus Consultation', code: 'CR-CONS-ANESTH', label: 'CR Consultation d’anesthésie' },
    { type: 'Comptes Rendus Consultation', code: 'CR-CONS-OPH', label: 'CR Consultation d’ophtalmologie' },
    { type: 'Comptes Rendus Consultation', code: 'CR-TELECONS', label: 'CR Téléconsultation' },
    { type: 'Lettres', code: 'LT-SOR', label: 'Lettre de sortie' },
    { type: 'Lettres', code: 'LT-AUTR', label: 'Autre lettre' },
    { type: 'Lettres', code: 'LT-TRANSF', label: 'Lettre de transfert' },
    { type: 'Ordonnances', code: 'ORDO-MED', label: 'Ordonnance de médicaments' },
    { type: 'Divers', code: 'MULTI', label: 'Document multi-pages' }
  ]
}
