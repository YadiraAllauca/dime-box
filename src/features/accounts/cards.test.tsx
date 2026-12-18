import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { addDays } from 'date-fns'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { saveAccount } from '@/db/repo'
import { HomePage } from '@/features/home/HomePage'
import { AccountDetailPage } from './AccountDetailPage'
import { AccountForm } from './AccountForm'

const base = { currency: 'USD', initialBalance: 0, archived: false }
let bank: string
let visa: string

// A statement that closed yesterday with $320.00 on it, due in two days.
beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  const now = Date.now()
  bank = await saveAccount({ ...base, kind: 'bank', name: 'Bank' })
  visa = await saveAccount({ ...base, kind: 'card', name: 'Visa', card: { closingDay: addDays(now, -1).getDate(), dueDay: addDays(now, 2).getDate(), payFromAccountId: bank } })
  await db.transactions.add({ id: 'buy', type: 'expense', amount: 32_000, accountId: visa, date: addDays(now, -5).getTime(), source: 'manual', createdAt: 0, updatedAt: 0 })
})

function open(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <HomePage /> },
      { path: '/accounts/:id', element: <AccountDetailPage /> },
      { path: '/accounts/:id/edit', element: <AccountForm /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

describe('credit card screens', () => {
  it('offers the statement settings on cards only', async () => {
    open(`/accounts/${visa}/edit`)
    const statement = await screen.findByRole('region', { name: 'Statement' })
    await waitFor(() => expect(within(statement).getByLabelText('Paid from (optional)')).toHaveValue(bank))
    await userEvent.selectOptions(screen.getByLabelText('Type'), 'bank')
    expect(screen.queryByRole('region', { name: 'Statement' })).not.toBeInTheDocument()
  })

  it('shows what is due on Home and pays it in full with a transfer', async () => {
    const router = open('/')
    const row = await screen.findByRole('link', { name: /Visa due in 2 days/ })
    expect(row).toHaveTextContent('$320.00')
    await userEvent.click(row)
    expect(router.state.location.pathname).toBe(`/accounts/${visa}`)

    const form = (await screen.findByRole('heading', { name: 'Pay Visa' })).parentElement!
    await waitFor(() => expect(within(form).getByLabelText(/You pay/)).toHaveValue('320.00'))
    await waitFor(() => expect(within(form).getByLabelText('From')).toHaveValue(bank))
    await userEvent.click(within(form).getByRole('button', { name: 'Pay' }))

    expect(await screen.findByText('Nothing due')).toBeInTheDocument()
    expect(await db.transactions.where('type').equals('transfer').toArray()).toMatchObject([{ accountId: bank, toAccountId: visa, amount: 32_000 }])
    await router.navigate('/')
    expect(await screen.findByText('Transactions')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Visa due/ })).not.toBeInTheDocument()
  })

  it('breaks the cycle down by category and steps back to earlier cycles', async () => {
    open(`/accounts/${visa}`)
    const cycle = await screen.findByRole('region', { name: 'Cycle spending' })
    expect(within(cycle).getByRole('heading', { name: 'This cycle' })).toBeInTheDocument()
    expect(within(cycle).getByRole('button', { name: 'Next cycle' })).toBeDisabled()
    await userEvent.click(within(cycle).getByRole('button', { name: 'Previous cycle' }))
    expect(within(cycle).getByText('No category')).toBeInTheDocument()
    expect(within(cycle).getAllByText('$320.00').length).toBeGreaterThan(0)
  })
})
