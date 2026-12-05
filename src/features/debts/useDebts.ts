import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { debtStatus, type DebtStatus } from '@/domain/debts'
import type { Debt, Transaction } from '@/domain/types'

export interface DebtRow {
  debt: Debt
  status: DebtStatus
  payments: Transaction[]
}

/** Every debt with its payments (newest first) and status. `undefined` while loading. */
export function useDebts(): DebtRow[] | undefined {
  return useLiveQuery(async () => {
    const debts = await db.debts.toArray()
    if (debts.length === 0) return []
    const txs = await db.transactions.where('debtId').anyOf(debts.map((d) => d.id)).toArray()
    return debts
      .map((debt) => {
        const payments = txs.filter((t) => t.debtId === debt.id).sort((a, b) => b.date - a.date)
        return { debt, payments, status: debtStatus(debt, payments) }
      })
      .sort((a, b) => b.status.owed - a.status.owed)
  }, [])
}
