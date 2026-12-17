import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, it } from 'vitest'
import { db } from '@/db/db'
import { addTransaction, saveAccount, saveCategory } from '@/db/repo'
import { TransactionEditor } from './TransactionEditor'

const base = { currency: 'USD', archived: false }
let cash: string
let visa: string
let wallet: string
let food: string

beforeEach(async () => {
  await db.delete()
  await db.open()
  await db.accounts.clear()
  await db.categories.clear()
  cash = await saveAccount({ ...base, kind: 'cash', name: 'Cash', initialBalance: 1_000 })
  visa = await saveAccount({ ...base, kind: 'card', name: 'Visa', initialBalance: -45_000 })
  wallet = await saveAccount({ ...base, kind: 'wallet', name: 'Wallet', initialBalance: 500 })
  food = await saveCategory({ name: 'Food', kind: 'expense', icon: 'utensils', archived: false })
})

function open(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/', element: <p>Home</p> },
      { path: '/new', element: <TransactionEditor /> },
      { path: '/transactions/:id', element: <TransactionEditor /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
}

async function enter(...keys: string[]) {
  for (const k of keys) await userEvent.click(await screen.findByRole('button', { name: k }))
  await userEvent.click(screen.getByRole('button', { name: /^Continue with/ }))
}

it('warns that cash would go below zero, and still saves', async () => {
  open('/new')
  await enter('2', '2', '00')
  await userEvent.selectOptions(screen.getByLabelText('Account'), cash)
  expect(await screen.findByRole('status')).toHaveTextContent('Cash would go to -$12.00')
  await userEvent.click(await screen.findByRole('button', { name: 'Food' }))
  await userEvent.click(screen.getByRole('button', { name: 'Save anyway' }))
  expect(await screen.findByText('Home')).toBeInTheDocument()
  expect(await db.transactions.toArray()).toMatchObject([{ type: 'expense', amount: 2_200, accountId: cash }])
})

it('says nothing for a card, or for an expense that fits', async () => {
  open('/new')
  await enter('9', '00')
  await userEvent.selectOptions(screen.getByLabelText('Account'), cash)
  expect(screen.getByRole('button', { name: 'Save expense' })).toBeInTheDocument()
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  await userEvent.selectOptions(screen.getByLabelText('Account'), visa)
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
})

it('warns about the account a transfer leaves, not the one it reaches', async () => {
  open('/new?type=transfer')
  await enter('8', '00')
  await userEvent.selectOptions(screen.getByLabelText('From account'), wallet)
  await userEvent.selectOptions(screen.getByLabelText('To account'), cash)
  const note = await screen.findByRole('status')
  expect(note).toHaveTextContent('Wallet would go to -$3.00')
  expect(note).not.toHaveTextContent('Cash')
})

it('does not count an edited expense twice', async () => {
  const id = await addTransaction({ type: 'expense', categoryId: food, amount: 500, accountId: cash, date: Date.now(), source: 'manual' })
  open(`/transactions/${id}`)
  await userEvent.click(await screen.findByRole('button', { name: 'Edit amount' }))
  // 500 → 1200: Cash started with 1000 and ends at -200. Counted twice it would be -700.
  for (const k of ['Delete last digit', 'Delete last digit', 'Delete last digit', '1', '2', '00']) await userEvent.click(screen.getByRole('button', { name: k }))
  await userEvent.click(screen.getByRole('button', { name: /^Continue with/ }))
  expect(await screen.findByRole('status')).toHaveTextContent('Cash is now at -$2.00')
  await waitFor(async () => expect((await db.transactions.get(id))?.amount).toBe(1_200))
})
