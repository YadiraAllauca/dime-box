import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { beforeEach, expect, it } from 'vitest'
import { db } from '@/db/db'
import { addTransaction, saveAccount, saveDebt } from '@/db/repo'
import { TransactionEditor } from '@/features/transactions/TransactionEditor'
import { DebtDetailPage } from './DebtDetailPage'

let debt: string
let first: string

// $1,000 borrowed on 1 Dec, with two $100 payments and a purchase already recorded.
beforeEach(async () => {
  await db.delete()
  await db.open()
  const accountId = await saveAccount({ currency: 'USD', initialBalance: 0, archived: false, kind: 'bank', name: 'Checking' })
  const spend = (payee: string, amount: number, month: number, day: number) =>
    addTransaction({ type: 'expense', payee, amount, accountId, date: new Date(2026, month, day, 9).getTime(), source: 'manual' })
  first = await spend('Credit Union', 10_000, 8, 5)
  await spend('Credit Union', 10_000, 9, 5)
  await spend('Market', 3_000, 11, 2)
  debt = await saveDebt({ lender: 'Credit Union', balance: 100_000, startDate: new Date(2026, 11, 1, 12).getTime(), installment: 10_000 })
})

function open(path: string) {
  const router = createMemoryRouter(
    [
      { path: '/debts/:id', element: <DebtDetailPage /> },
      { path: '/transactions/:id', element: <TransactionEditor /> },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
  return router
}

it('links recorded expenses from the debt, then unlinks one from its transaction', async () => {
  const router = open(`/debts/${debt}`)
  await userEvent.click(await screen.findByRole('button', { name: 'Link existing payments' }))
  const list = await screen.findByRole('list', { name: 'Expenses' })
  // Likely payments come first, although the purchase is newer. Nothing is picked yet.
  const boxes = within(list).getAllByRole('checkbox')
  expect(within(list).getAllByRole('listitem').map((li) => /Credit Union|Market/.exec(li.textContent!)![0])).toEqual(['Credit Union', 'Credit Union', 'Market'])
  expect(screen.getByRole('button', { name: 'Link' })).toBeDisabled()

  await userEvent.click(boxes[0]!)
  await userEvent.click(boxes[1]!)
  expect(screen.getByText(/You'll owe \$800\.00 after linking\. The borrowed date moves back to 5 Sep 2026/)).toBeInTheDocument()
  // Searching for something else keeps the selection.
  await userEvent.type(screen.getByRole('searchbox'), 'market')
  expect(screen.getAllByRole('checkbox')).toHaveLength(1)
  await userEvent.click(screen.getByRole('button', { name: 'Link 2' }))

  await waitFor(() => expect(screen.getByRole('region', { name: 'Balance' })).toHaveTextContent('$800.00'))
  expect(await db.transactions.count()).toBe(3)

  await router.navigate(`/transactions/${first}`)
  await userEvent.click(await screen.findByRole('button', { name: 'Unlink' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Unlink' })).not.toBeInTheDocument())
  expect(await db.transactions.get(first)).not.toHaveProperty('debtId')
  expect(await db.transactions.where('debtId').equals(debt).count()).toBe(1)
})
