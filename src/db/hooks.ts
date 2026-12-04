import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo } from 'react'
import { balances, splitBalances, type BalanceSplit, type Period } from '@/domain/ledger'
import type { Account, Budget, CaptureItem, Category, Recurring, Transaction } from '@/domain/types'
import { db } from './db'

const EMPTY: never[] = []

export function useAccounts(includeArchived = false): Account[] {
  return (
    useLiveQuery(
      () => db.accounts.toArray().then((a) => a.filter((x) => includeArchived || !x.archived).sort((x, y) => x.createdAt - y.createdAt)),
      [includeArchived],
    ) ?? EMPTY
  )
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
  const accounts = useAccounts(true)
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
  const accounts = useAccounts()
  const txs = useTransactions()
  return useMemo(() => {
    const byAccount = balances(accounts, txs)
    return { accounts, byAccount, ...splitBalances(accounts, byAccount) }
  }, [accounts, txs])
}
