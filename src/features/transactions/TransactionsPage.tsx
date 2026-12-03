import { format, isToday, isYesterday, startOfDay } from 'date-fns'
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAccounts, useCategoryMap, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import type { Transaction, TransactionType } from '@/domain/types'
import { Empty, inputClass, Screen } from '@/ui/primitives'
import { TransactionRow } from './TransactionRow'

const FILTERS: Array<{ value: TransactionType | 'all'; label: string }> = [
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

export function TransactionsPage() {
  const { baseCurrency } = useSettings()
  const txs = useTransactions()
  const categories = useCategoryMap()
  const accounts = useAccounts(true)
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  const [filter, setFilter] = useState<TransactionType | 'all'>('all')
  const [query, setQuery] = useState('')

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase()
    const out = new Map<number, Transaction[]>()
    for (const t of txs) {
      if (filter !== 'all' && t.type !== filter) continue
      if (q) {
        const hay = [t.payee, t.note, t.categoryId && categories.get(t.categoryId)?.name].join(' ').toLowerCase()
        if (!hay.includes(q)) continue
      }
      const day = startOfDay(t.date).getTime()
      out.set(day, [...(out.get(day) ?? []), t])
    }
    return [...out.entries()]
  }, [txs, filter, query, categories])

  return (
    <Screen title="Transactions">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search payee, note or category"
          aria-label="Search transactions"
          className={`${inputClass} pl-12`}
        />
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setFilter(f.value)}
            aria-pressed={filter === f.value}
            className={
              filter === f.value
                ? 'rounded-full bg-ink px-4 py-2 text-sm font-semibold whitespace-nowrap text-white'
                : 'rounded-full bg-surface px-4 py-2 text-sm font-semibold whitespace-nowrap'
            }
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-4">
        {groups.length === 0 && <Empty title="Nothing here">Try another filter or add a transaction.</Empty>}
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
      </div>
    </Screen>
  )
}
