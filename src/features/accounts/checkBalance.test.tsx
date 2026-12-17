import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, it } from 'vitest'
import { db } from '@/db/db'
import { saveAccount } from '@/db/repo'
import { AccountDetailPage } from './AccountDetailPage'
import { AccountForm } from './AccountForm'
import { AccountsPage } from './AccountsPage'

const base = { currency: 'USD', archived: false }
let cash: string
let visa: string

// Cash started at zero and has a $12.00 expense; the card owes $450.00.
beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  cash = await saveAccount({ ...base, kind: 'cash', name: 'Cash', initialBalance: 0 })
  visa = await saveAccount({ ...base, kind: 'card', name: 'Visa', initialBalance: -45_000 })
  await db.transactions.add({ id: 'lunch', type: 'expense', amount: 1_200, accountId: cash, date: Date.now(), source: 'manual', createdAt: 0, updatedAt: 0 })
})

function open(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Home</p> },
      { path: '/accounts', element: <AccountsPage /> },
      { path: '/accounts/new', element: <AccountForm /> },
      { path: '/accounts/:id', element: <AccountDetailPage /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
}

it('marks cash below zero in the list, never a card', async () => {
  open('/accounts')
  const row = await screen.findByRole('link', { name: /Cash/ })
  await waitFor(() => expect(row).toHaveTextContent('Check balance'))
  expect(screen.getByRole('link', { name: /Visa/ })).not.toHaveTextContent('Check balance')
})

it('sets the real balance through the starting balance, with no new transaction', async () => {
  open(`/accounts/${cash}`)
  const box = await screen.findByRole('region', { name: 'Check balance' })
  await userEvent.click(within(box).getByRole('button', { name: 'Set balance' }))
  await userEvent.type(within(box).getByLabelText(/Balance now/), '30')
  await userEvent.click(within(box).getByRole('button', { name: 'Set balance' }))
  await waitFor(() => expect(screen.queryByRole('region', { name: 'Check balance' })).not.toBeInTheDocument())
  expect(await db.accounts.get(cash)).toMatchObject({ initialBalance: 4_200 })
  expect(await db.transactions.count()).toBe(1)
})

it('does not mark a card that owes money', async () => {
  open(`/accounts/${visa}`)
  await screen.findByRole('heading', { name: 'Visa' })
  expect(screen.queryByRole('region', { name: 'Check balance' })).not.toBeInTheDocument()
})

it('rejects a negative starting balance on a wallet, not on a card', async () => {
  open('/accounts/new')
  await userEvent.type(await screen.findByLabelText('Name'), 'De Una')
  await userEvent.type(screen.getByLabelText(/Balance when you start/), '-50')
  await userEvent.selectOptions(screen.getByLabelText('Type'), 'wallet')
  await userEvent.click(screen.getByRole('button', { name: 'Add account' }))
  expect(await screen.findByRole('alert')).toHaveTextContent("can't start below zero")
  expect(await db.accounts.count()).toBe(2)

  await userEvent.selectOptions(screen.getByLabelText('Type'), 'card')
  await userEvent.click(screen.getByRole('button', { name: 'Add account' }))
  await waitFor(async () => expect(await db.accounts.count()).toBe(3))
  expect((await db.accounts.toArray()).find((a) => a.name === 'De Una')).toMatchObject({ kind: 'card', initialBalance: -5_000 })
})
