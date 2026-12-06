import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Transaction } from '@/domain/types'
import { TransactionList } from './TransactionList'

const day = new Date(2020, 2, 4, 12).getTime()
const tx = (i: number, over: Partial<Transaction> = {}): Transaction => ({
  id: `t${i}`,
  type: 'expense',
  amount: 100,
  accountId: 'a',
  date: day,
  payee: `Shop ${i}`,
  source: 'manual',
  createdAt: 0,
  updatedAt: 0,
  ...over,
} as Transaction)

function show(txs: Transaction[]) {
  render(
    <MemoryRouter>
      <TransactionList txs={txs} />
    </MemoryRouter>,
  )
}

afterEach(() => vi.unstubAllGlobals())

describe('TransactionList', () => {
  it('shows the date once, in the day heading, with the net total', () => {
    show([tx(1, { amount: 800 }), tx(2, { amount: 22 }), tx(3, { type: 'income', amount: 500 })])
    expect(screen.getByRole('heading', { name: 'Wed, 4 Mar 2020' })).toBeInTheDocument()
    expect(screen.getAllByText(/4 Mar/)).toHaveLength(1)
    expect(screen.getByText('-$3.22')).toBeInTheDocument()
  })

  it('shows no total on a day with only transfers', () => {
    show([tx(1, { type: 'transfer', amount: 5000, toAccountId: 'b' })])
    expect(screen.getAllByText(/\$/)).toHaveLength(1)
  })

  it('totals the whole day even when only part of it is drawn', () => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    show(Array.from({ length: 50 }, (_, i) => tx(i)))
    expect(screen.getAllByRole('link')).toHaveLength(40)
    expect(screen.getByText('-$50.00')).toBeInTheDocument()
  })
})
