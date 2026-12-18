import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays } from 'date-fns'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { addLoan, saveAccount } from '@/db/repo'
import { LoanDetailPage } from './LoanDetailPage'

let bank: string
let loan: string

// $500.00 lent ten days ago, $550.00 expected back in twenty days.
beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  bank = await saveAccount({ currency: 'USD', initialBalance: 100_000, archived: false, kind: 'bank', name: 'Bank' })
  const now = Date.now()
  loan = await addLoan({ person: 'Saul', note: '', principal: 50_000, accountId: bank, lentDate: addDays(now, -10).getTime(), dueDate: addDays(now, 20).getTime(), expectedTotal: 55_000 })
})

function open() {
  render(<RouterProvider router={createMemoryRouter([{ path: '/loans/:id', element: <LoanDetailPage /> }], { initialEntries: [`/loans/${loan}`] })} />)
}

describe('loan detail', () => {
  it('shows what is expected, the terms as chips and the facts', async () => {
    open()
    const status = await screen.findByRole('region', { name: 'Status' })
    expect(status).toHaveTextContent('Still expected')
    expect(status).toHaveTextContent('$550.00')
    const terms = within(status).getByRole('list', { name: 'Terms' })
    expect(terms).toHaveTextContent(/Due .+ · 20 days/)
    expect(terms).toHaveTextContent('+$50.00 (10%)')
    expect(screen.getByText('Time out').parentElement).toHaveTextContent('10 days')
    expect(screen.getByText('Nothing received yet.')).toBeInTheDocument()
  })

  it('records a payment from a one-tap amount and splits it', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: /Record payment/ }))
    expect(screen.getByLabelText(/Payment/)).toHaveValue('550.00')
    expect(screen.getByRole('button', { name: /^All/ })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('Returns the amount lent + $50.00 interest')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /^Amount lent/ }))
    expect(screen.getByLabelText(/Payment/)).toHaveValue('500.00')
    expect(screen.getByText('$0.00 still out after this')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Save payment' }))

    expect(await screen.findByText('Returned')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Status' })).toHaveTextContent('91% back')
    expect(screen.getByRole('button', { name: /Accept as repaid, \$50.00 short/ })).toBeInTheDocument()
  })

  it('edits and deletes from the pencil', async () => {
    open()
    await userEvent.click(await screen.findByRole('button', { name: 'Edit loan' }))
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument()
    expect(screen.queryByRole('region', { name: 'Status' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Close' }))
    await waitFor(() => expect(screen.getByRole('region', { name: 'Status' })).toBeInTheDocument())
  })
})
