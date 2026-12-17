import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, it } from 'vitest'
import { db } from '@/db/db'
import { addTransaction, saveAccount, saveCategory } from '@/db/repo'
import { TransactionEditor } from './TransactionEditor'

let id: string

beforeEach(async () => {
  await db.delete()
  await db.open()
  const accountId = await saveAccount({ currency: 'USD', initialBalance: 0, archived: false, kind: 'bank', name: 'Checking' })
  const categoryId = await saveCategory({ name: 'Food', kind: 'expense', icon: 'utensils', archived: false })
  id = await addTransaction({ type: 'expense', categoryId, payee: 'Market', note: 'old', amount: 3_000, accountId, date: Date.now(), source: 'manual' })
  const router = createMemoryRouter([{ path: '/transactions/:id', element: <TransactionEditor /> }], { initialEntries: [`/transactions/${id}`] })
  render(<RouterProvider router={router} />)
})

it('saves edits to an existing transaction without a save button', async () => {
  const note = await screen.findByDisplayValue('old')
  expect(screen.queryByRole('button', { name: /^Save/ })).not.toBeInTheDocument()
  await userEvent.clear(note)
  await waitFor(async () => expect((await db.transactions.get(id))?.note).toBeUndefined())
  await userEvent.type(note, 'groceries')
  await waitFor(async () => expect((await db.transactions.get(id))?.note).toBe('groceries'))
})

it('keeps the stored transaction while an edit is incomplete', async () => {
  await screen.findByDisplayValue('old')
  await userEvent.click(screen.getByRole('tab', { name: 'Income' }))
  await userEvent.type(screen.getByDisplayValue('old'), 'er')
  await new Promise((r) => setTimeout(r, 50))
  expect(await db.transactions.get(id)).toMatchObject({ type: 'expense', note: 'old' })
})
