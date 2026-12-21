import { afterEach, describe, expect, it, vi } from 'vitest'
import { docTypesFixture } from '__tests__/data/docTypes'
import { getAllDocTypes, setAllDocTypes } from 'utils/docTypesHelper'

const get = vi.fn()

vi.mock('services/apiBackend', () => ({
  default: {
    get: (...args: unknown[]) => get(...args)
  }
}))

import { ensureDocTypesLoaded, getDocTypesStatus, loadDocTypes, subscribeDocTypes } from '../serviceDocTypes'

const otherReferential = {
  chapters: [{ code: 'NEW', display: 'Nouveau chapitre' }],
  docTypes: [{ type: 'Nouveau chapitre', code: 'NEW-1', label: 'Nouveau type' }]
}
const emptyReferential = { chapters: [], docTypes: [] }

describe('serviceDocTypes', () => {
  afterEach(() => {
    get.mockReset()
    vi.restoreAllMocks()
    setAllDocTypes(docTypesFixture)
  })

  describe('loadDocTypes', () => {
    it('charge le référentiel depuis le back et le garde en mémoire', async () => {
      get.mockResolvedValue({ data: otherReferential })
      await expect(loadDocTypes()).resolves.toEqual(otherReferential)
      expect(get).toHaveBeenCalledWith('/cohort/doc-types/')
      expect(getAllDocTypes()).toEqual(otherReferential)
    })

    it('échoue sans toucher au référentiel quand le back renvoie une erreur (résolue par axios)', async () => {
      get.mockResolvedValue(new Error('Request failed with status code 500'))
      await expect(loadDocTypes()).rejects.toThrow()
      expect(getAllDocTypes()).toEqual(docTypesFixture)
    })

    it('échoue quand le référentiel est vide', async () => {
      get.mockResolvedValue({ data: emptyReferential })
      await expect(loadDocTypes()).rejects.toThrow()
    })
  })

  describe('ensureDocTypesLoaded', () => {
    it("n'appelle pas le back quand le référentiel est déjà en mémoire", async () => {
      await expect(ensureDocTypesLoaded()).resolves.toEqual(docTypesFixture)
      expect(get).not.toHaveBeenCalled()
      expect(getDocTypesStatus()).toBe('loaded')
    })

    it("ne fait qu'un appel pour des demandes simultanées et notifie les abonnés", async () => {
      setAllDocTypes(emptyReferential)
      get.mockResolvedValue({ data: otherReferential })
      const listener = vi.fn()
      const unsubscribe = subscribeDocTypes(listener)

      const [first, second] = await Promise.all([ensureDocTypesLoaded(), ensureDocTypesLoaded()])

      expect(first).toEqual(otherReferential)
      expect(second).toEqual(otherReferential)
      expect(get).toHaveBeenCalledTimes(1)
      expect(getDocTypesStatus()).toBe('loaded')
      expect(listener).toHaveBeenCalled()
      unsubscribe()
    })

    it("passe en erreur quand le chargement échoue, puis réessaie à l'appel suivant", async () => {
      setAllDocTypes(emptyReferential)
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      get.mockResolvedValueOnce(new Error('Request failed with status code 500'))

      await expect(ensureDocTypesLoaded()).rejects.toThrow()
      expect(getDocTypesStatus()).toBe('error')

      get.mockResolvedValueOnce({ data: otherReferential })
      await expect(ensureDocTypesLoaded()).resolves.toEqual(otherReferential)
      expect(getDocTypesStatus()).toBe('loaded')
    })
  })
})
