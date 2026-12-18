import { expect, afterEach } from 'vitest'
import { cleanup } from '@testing-library/react'
import * as matchers from '@testing-library/jest-dom/matchers'
import '@testing-library/jest-dom/vitest'
import { setAllDocTypes } from 'utils/docTypesHelper'
import { docTypesFixture } from './data/docTypes'

// le référentiel des types de documents est chargé depuis le back au démarrage de l'application (PrivateRoute)
setAllDocTypes(docTypesFixture)

// ajoute les méthodes react-testing-library à Vitest pour l'autocompletion
expect.extend(matchers)

// jsdom ne sait pas défiler
window.scrollTo = () => undefined

afterEach(() => {
  // Après chaque test, on peut executer des fonctions au besoin
  cleanup()
}) // Default on import: runs it after each test.
