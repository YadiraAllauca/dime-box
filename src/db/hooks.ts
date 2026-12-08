import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { balances, splitBalances, type BalanceSplit, type Period } from '@/domain/ledger'
import type { Account, Budget, CaptureItem, Category, EmailBox, Loan, Recurring, Transaction } from '@/domain/types'
import { db } from './db'
import { sortAccountsByName } from '@/domain/accounts'

const EMPTY: never[] = []

/** The user's accounts in alphabetical order. The internal "Lent" account is left out unless `includeLoan`. */
export function useAccounts(includeArchived = false, includeLoan = false): Account[] {
  return (
    useLiveQuery(
      () =>
        db.accounts
          .toArray()
          .then((a) => sortAccountsByName(a.filter((x) => (includeArchived || !x.archived) && (includeLoan || x.kind !== 'loan')))),
      [includeArchived, includeLoan],
    ) ?? EMPTY
  )
}

/** Connected and unfinished mailboxes, oldest first. Undefined while loading. */
export function useEmailBoxes(): EmailBox[] | undefined {
  return useLiveQuery(() => db.emailBoxes.toArray().then((b) => b.sort((x, y) => x.createdAt - y.createdAt)), [])
}

export function useLoans(): Loan[] {
  return useLiveQuery(() => db.loans.toArray(), []) ?? EMPTY
}

/** Every transaction that belongs to a loan (lending, repayments, interest), newest first. */
export function useLoanTransactions(): Transaction[] {
  return useLiveQuery(() => db.transactions.where('loanId').above('').toArray().then((t) => t.sort((a, b) => b.date - a.date)), []) ?? EMPTY
}

export function useRecurring(): Recurring[] {
  return useLiveQuery(() => db.recurring.toArray().then((r) => r.sort((a, b) => b.createdAt - a.createdAt)), []) ?? EMPTY
}

export function useCategories(): Category[] {
  return useLiveQuery(() => db.categories.toArray().then((c) => c.sort((a, b) => a.createdAt - b.createdAt)), []) ?? EMPTY
}

export function useCategoryMap(): Map<string, Category> {
  const categories = useCategories()
  return useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories])
}

export function useAccountMap(): Map<string, Account> {
  const accounts = useAccounts(true, true)
  return useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
}

/** Transactions, newest first. Pass a period to limit the range. */
export function useTransactions(period?: Period): Transaction[] {
  return (
    useLiveQuery(() => {
      const coll = period
        ? db.transactions.where('date').between(period.start, period.end, true, true)
        : db.transactions.orderBy('date')
      return coll.reverse().toArray()
    }, [period?.start, period?.end]) ?? EMPTY
  )
}

export function useBudgets(): Budget[] {
  return useLiveQuery(() => db.budgets.toArray(), []) ?? EMPTY
}

export function useCaptures(status?: CaptureItem['status'][]): CaptureItem[] {
  const key = status?.join(',') ?? ''
  return (
    useLiveQuery(
      () =>
        (status ? db.captures.where('status').anyOf(status) : db.captures.toCollection())
          .toArray()
          .then((rows) => rows.sort((a, b) => b.receivedAt - a.receivedAt)),
      [key],
    ) ?? EMPTY
  )
}

export function useBalances(): { accounts: Account[]; byAccount: Map<string, number> } & BalanceSplit {
  const accounts = useAccounts(false, true)
  const txs = useTransactions()
  return useMemo(() => {
    const byAccount = balances(accounts, txs)
    return { accounts, byAccount, ...splitBalances(accounts, byAccount) }
  }, [accounts, txs])
}
