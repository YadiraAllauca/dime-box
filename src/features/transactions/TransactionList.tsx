import { format, isToday, isYesterday, startOfDay } from 'date-fns'
import { clsx } from 'clsx'
import { useMemo } from 'react'
import { useAccounts, useCategoryMap } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import type { Transaction, TransactionType } from '@/domain/types'
import { Empty } from '@/ui/primitives'
import { TransactionRow } from './TransactionRow'

export type TypeFilter = TransactionType | 'all'

const TYPE_FILTERS: Array<{ value: TypeFilter; label: string }> = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Expenses' },
  { value: 'income', label: 'Income' },
  { value: 'transfer', label: 'Transfers' },
]

function dayLabel(ts: number): string {
  if (isToday(ts)) return 'Today'
  if (isYesterday(ts)) return 'Yesterday'
  return format(ts, 'd MMMM yyyy')
}

/** Pill row to pick a transaction type. */
export function TypeChips({ value, onChange, options = TYPE_FILTERS }: { value: TypeFilter; onChange: (v: TypeFilter) => void; options?: typeof TYPE_FILTERS }) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-1">
      {options.map((f) => (
        <button
          key={f.value}
          type="button"
          onClick={() => onChange(f.value)}
          aria-pressed={value === f.value}
          className={clsx(
            'rounded-full px-4 py-2 text-sm font-semibold whitespace-nowrap',
            value === f.value ? 'bg-ink text-white' : 'bg-surface',
          )}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}

/** Transactions grouped by day, newest first (input order is kept within the list). */
export function TransactionList({ txs, empty = 'Try another filter or add a transaction.' }: { txs: readonly Transaction[]; empty?: string }) {
  const { baseCurrency } = useSettings()
  const categories = useCategoryMap()
  const accounts = useAccounts(true)
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const groups = useMemo(() => {
    const out = new Map<number, Transaction[]>()
    for (const t of txs) {
      const day = startOfDay(t.date).getTime()
      out.set(day, [...(out.get(day) ?? []), t])
    }
    return [...out.entries()]
  }, [txs])

  if (groups.length === 0) return <Empty title="Nothing here">{empty}</Empty>
  return (
    <>
      {groups.map(([day, items]) => (
        <section key={day} className="mt-4">
          <h2 className="text-center text-sm font-medium text-muted">{dayLabel(day)}</h2>
          <div className="mt-1 rounded-card bg-surface px-4">
            {items.map((tx) => (
              <TransactionRow
                key={tx.id}
                tx={tx}
                category={tx.categoryId ? categories.get(tx.categoryId) : undefined}
                account={accountMap.get(tx.accountId)}
                toAccount={tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined}
                currency={baseCurrency}
              />
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
