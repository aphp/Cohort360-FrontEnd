import { act, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { docTypesFixture } from '__tests__/data/docTypes'
import { setAllDocTypes } from 'utils/docTypesHelper'

const get = vi.fn()

vi.mock('services/apiBackend', () => ({
  default: {
    get: (...args: unknown[]) => get(...args)
  }
}))

import { ensureDocTypesLoaded } from 'services/aphp/serviceDocTypes'
import useDocTypes from '../useDocTypes'

const emptyReferential = { chapters: [], docTypes: [] }

describe('useDocTypes', () => {
  afterEach(() => {
    get.mockReset()
    vi.restoreAllMocks()
    setAllDocTypes(docTypesFixture)
  })

  it('renvoie directement un référentiel déjà chargé, sans appel au back', () => {
    const { result } = renderHook(() => useDocTypes())
    expect(result.current.status).toBe('loaded')
    expect(result.current.docTypes).toEqual(docTypesFixture)
    expect(get).not.toHaveBeenCalled()
  })

  it('lance le chargement et rafraîchit le composant quand le référentiel arrive', async () => {
    setAllDocTypes(emptyReferential)
    get.mockResolvedValue({ data: docTypesFixture })
    const { result } = renderHook(() => useDocTypes())
    await waitFor(() => expect(result.current.status).toBe('loaded'))
    expect(result.current.docTypes).toEqual(docTypesFixture)
    expect(get).toHaveBeenCalledTimes(1)
  })

  it('passe en erreur, puis se met à jour quand un autre écran recharge le référentiel', async () => {
    setAllDocTypes(emptyReferential)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    get.mockResolvedValueOnce(new Error('Request failed with status code 500'))
    const { result } = renderHook(() => useDocTypes())
    await waitFor(() => expect(result.current.status).toBe('error'))

    get.mockResolvedValueOnce({ data: docTypesFixture })
    await act(() => ensureDocTypesLoaded()) // ex. une recherche de documents par type
    await waitFor(() => expect(result.current.status).toBe('loaded'))
    expect(result.current.docTypes).toEqual(docTypesFixture)
  })
})
