import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { DateField } from './DateField'
import { toDateInput } from './dateInput'

describe('DateField', () => {
  it('shows the date day first', () => {
    render(<DateField value="2026-03-04" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: '4 Mar 2026' })).toBeInTheDocument()
  })

  it('picks a day from the calendar and closes it', async () => {
    const onChange = vi.fn<(value: string) => void>()
    render(<DateField value="2026-03-04" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: '4 Mar 2026' }))
    const dialog = screen.getByRole('dialog', { name: 'Pick a date' })
    expect(within(dialog).getByText('March 2026')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByText('17'))
    expect(onChange).toHaveBeenCalledWith('2026-03-17')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('does not pick a day before `min`', async () => {
    const onChange = vi.fn<(value: string) => void>()
    render(<DateField value="" min="2026-03-10" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: 'Pick a date' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('March 2026')).toBeInTheDocument()
    await userEvent.click(within(dialog).getByText('9'))
    expect(onChange).not.toHaveBeenCalled()
    await userEvent.click(within(dialog).getByText('10'))
    expect(onChange).toHaveBeenCalledWith('2026-03-10')
  })

  it('closes on Cancel without changing the value', async () => {
    const onChange = vi.fn<(value: string) => void>()
    render(<DateField value="2026-03-04" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: '4 Mar 2026' }))
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('clears an optional date', async () => {
    const onChange = vi.fn<(value: string) => void>()
    render(<DateField value="2026-03-04" onChange={onChange} clearable />)
    await userEvent.click(screen.getByRole('button', { name: 'Clear date' }))
    expect(onChange).toHaveBeenCalledWith('')
  })

  it('picks today from the shortcut', async () => {
    const onChange = vi.fn<(value: string) => void>()
    render(<DateField value="2026-03-04" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: '4 Mar 2026' }))
    await userEvent.click(screen.getByRole('button', { name: 'Today' }))
    expect(onChange).toHaveBeenCalledWith(toDateInput(Date.now()))
  })

  it('sets date and time together on Apply', async () => {
    const onChange = vi.fn<(value: string) => void>()
    render(<DateField withTime value="2026-03-04T09:30" onChange={onChange} />)
    await userEvent.click(screen.getByRole('button', { name: '4 Mar 2026, 09:30' }))
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByText('17'))
    expect(onChange).not.toHaveBeenCalled()
    expect(within(dialog).getByText('Tuesday, 17 March')).toBeInTheDocument()
    const hour = within(dialog).getByRole('textbox', { name: 'Hour' })
    await userEvent.clear(hour)
    await userEvent.type(hour, '7')
    const minute = within(dialog).getByRole('textbox', { name: 'Minute' })
    await userEvent.clear(minute)
    await userEvent.type(minute, '75')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Apply' }))
    expect(onChange).toHaveBeenCalledWith('2026-03-17T07:59')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})
