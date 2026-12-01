import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import MenuButtonFilter from 'components/Researches/MenuButtonFilter'

describe('MenuButtonFilter', () => {
  it('opens the pickers when dates come from the URL as YYYY-MM-DD strings (page reload)', () => {
    render(
      <MenuButtonFilter
        startDate="2026-09-01"
        endDate="2026-09-15"
        onChangeStartDate={vi.fn()}
        onChangeEndDate={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Du .* au / }))

    expect(screen.getByDisplayValue('01/09/2026')).toBeInTheDocument()
    expect(screen.getByDisplayValue('15/09/2026')).toBeInTheDocument()
  })

  it('emits the URL dates unchanged when applying without editing', () => {
    const onChangeStartDate = vi.fn()
    const onChangeEndDate = vi.fn()
    render(
      <MenuButtonFilter
        startDate="2026-09-01"
        endDate={null}
        onChangeStartDate={onChangeStartDate}
        onChangeEndDate={onChangeEndDate}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /À partir du/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))

    expect(onChangeStartDate).toHaveBeenCalledWith('2026-09-01')
    expect(onChangeEndDate).toHaveBeenCalledWith(null)
  })

  it('emits a YYYY-MM-DD string, not a Moment, when a date is picked', () => {
    const onChangeStartDate = vi.fn()
    render(
      <MenuButtonFilter
        startDate="2026-09-01"
        endDate={null}
        onChangeStartDate={onChangeStartDate}
        onChangeEndDate={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /À partir du/ }))
    fireEvent.click(screen.getAllByRole('button', { name: /^Choisir la date/ })[0])
    fireEvent.click(within(screen.getByRole('grid')).getByRole('gridcell', { name: '10' }))
    fireEvent.click(screen.getByRole('button', { name: 'Appliquer' }))

    expect(onChangeStartDate).toHaveBeenCalledWith('2026-09-10')
  })

  it('shows empty pickers once the applied filter is cleared while the component stays mounted', () => {
    const { rerender } = render(
      <MenuButtonFilter startDate="2026-09-01" endDate={null} onChangeStartDate={vi.fn()} onChangeEndDate={vi.fn()} />
    )

    rerender(<MenuButtonFilter startDate={null} endDate={null} onChangeStartDate={vi.fn()} onChangeEndDate={vi.fn()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Toutes les dates' }))

    expect(screen.queryByDisplayValue('01/09/2026')).not.toBeInTheDocument()
  })

  it('drops an unapplied pick when the menu is closed and reopened', async () => {
    const user = userEvent.setup()
    const onChangeStartDate = vi.fn()
    render(
      <MenuButtonFilter
        startDate="2026-09-01"
        endDate={null}
        onChangeStartDate={onChangeStartDate}
        onChangeEndDate={vi.fn()}
      />
    )

    await user.click(screen.getByRole('button', { name: /À partir du/ }))
    await user.click(screen.getAllByRole('spinbutton', { name: 'Jour' })[0])
    await user.keyboard('10')
    await user.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument())

    await user.click(screen.getByRole('button', { name: /À partir du/ }))
    expect(screen.getByDisplayValue('01/09/2026')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Appliquer' }))
    expect(onChangeStartDate).toHaveBeenCalledWith('2026-09-01')
  })

  it('signale une fin antérieure au début et désactive Appliquer', () => {
    render(
      <MenuButtonFilter
        startDate="2026-09-15"
        endDate="2026-09-01"
        onChangeStartDate={vi.fn()}
        onChangeEndDate={vi.fn()}
      />
    )

    fireEvent.click(screen.getByRole('button', { name: /Du .* au / }))

    expect(screen.getByText('Fin antérieure au début')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Appliquer' })).toBeDisabled()
  })

  it('désactive Appliquer tant que la date est incomplète', async () => {
    const user = userEvent.setup()
    render(<MenuButtonFilter startDate={null} endDate={null} onChangeStartDate={vi.fn()} onChangeEndDate={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: 'Toutes les dates' }))
    expect(screen.getByRole('button', { name: 'Appliquer' })).toBeEnabled()

    await user.click(screen.getAllByRole('spinbutton', { name: 'Jour' })[0])
    await user.keyboard('0110')
    expect(screen.getByRole('button', { name: 'Appliquer' })).toBeDisabled()

    await user.keyboard('2026')
    expect(screen.getByRole('button', { name: 'Appliquer' })).toBeEnabled()
  })
})
