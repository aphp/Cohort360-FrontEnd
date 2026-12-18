import React from 'react'
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import RequestShareForm from 'components/Researches/Modals/components/RequestShareForm'

// the table of the users to share with is not under test (its imports load react-pdf, not available in jsdom)
vi.mock('components/Researches/Modals/components/usersTable', () => ({ default: () => null }))
vi.mock('services/aphp/serviceUsers', () => ({
  getUsers: vi.fn().mockResolvedValue({ users: [], total: 0 })
}))

const USER_SEARCH_HELP =
  "Saisissez l'identifiant APH, le nom de famille ou l'adresse e-mail complets de la personne. Une saisie partielle ne renvoie aucun résultat."

describe('RequestShareForm', () => {
  it('explains on the info icon that the user search needs the complete APH, last name or email', async () => {
    render(<RequestShareForm currentRequest={undefined} onChangeValue={vi.fn()} error={null} />)

    await userEvent.hover(screen.getByTestId('InfoIcon'))
    expect(await screen.findByRole('tooltip')).toHaveTextContent(USER_SEARCH_HELP)
  })
})
