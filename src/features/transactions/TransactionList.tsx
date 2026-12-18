import { clsx } from 'clsx'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useAccounts, useCategoryMap } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { dayLabel, groupByDay } from '@/domain/dayGroups'
import { formatMoney } from '@/domain/money'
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

/** Pill row to pick a transaction type. The pills share the width, so the row never scrolls sideways. */
export function TypeChips({ value, onChange, options = TYPE_FILTERS }: { value: TypeFilter; onChange: (v: TypeFilter) => void; options?: typeof TYPE_FILTERS }) {
  return (
    <div className="flex gap-1.5">
      {options.map((f) => (
        <button
          key={f.value}
          type="button"
          onClick={() => onChange(f.value)}
          aria-pressed={value === f.value}
          className={clsx(
            'min-w-0 flex-1 rounded-full px-1 py-2 text-center text-[13px] font-semibold whitespace-nowrap',
            value === f.value ? 'bg-ink text-white' : 'bg-surface',
          )}
        >
          {f.label}
        </button>
      ))}
    </div>
  )
}

/** Rows drawn at first, and added each time the end of the list comes into view. */
const PAGE = 40

/**
 * Transactions grouped by day, newest first (input order is kept within the list).
 * Only the first rows are drawn; more are added as the user scrolls (infinite scroll),
 * so a long history doesn't slow the screen down. Give it a `key` to start over when the filter changes.
 * `unordered` is for a list that isn't in date order: each row keeps its place under its own date, without day totals.
 */
export function TransactionList({
  txs,
  empty = 'Try another filter or add a transaction.',
  unordered = false,
}: {
  txs: readonly Transaction[]
  empty?: string
  unordered?: boolean
}) {
  const { baseCurrency } = useSettings()
  const categories = useCategoryMap()
  const accounts = useAccounts(true, true)
  const accountMap = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts])
  // Without IntersectionObserver (very old browsers) draw everything at once.
  const [shown, setShown] = useState(() => (typeof IntersectionObserver === 'undefined' ? Infinity : PAGE))
  const sentinel = useRef<HTMLDivElement>(null)
  const hasMore = shown < txs.length

  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore) return
    // Start loading a little before the end is reached, so scrolling never stops.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return
        setShown((n) => n + PAGE)
        // Observe again: if the end is still in view after adding rows, this fires once more.
        observer.unobserve(el)
        observer.observe(el)
      },
      { rootMargin: '600px' },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore])

  // Group the whole list first, so a day's total doesn't depend on how many rows are drawn.
  const days = useMemo(() => groupByDay(txs, unordered), [txs, unordered])
  const groups = useMemo(() => {
    const out: Array<{ day: number; net: number; hasNet: boolean; items: Transaction[] }> = []
    let left = shown
    for (const g of days) {
      if (left <= 0) break
      out.push({ day: g.day, net: g.net, hasNet: g.hasNet, items: g.txs.slice(0, left) })
      left -= g.txs.length
    }
    return out
  }, [days, shown])

  if (groups.length === 0) return <Empty title="Nothing here">{empty}</Empty>
  return (
    <>
      {groups.map(({ day, net, hasNet, items }) => (
        <section key={`${day}:${items[0]?.id}`} className="mt-4">
          <div className="flex items-baseline justify-between gap-3 px-4 text-sm font-medium text-muted">
            <h2>{dayLabel(day)}</h2>
            {hasNet && !unordered && <span className="tabular-nums">{formatMoney(net, baseCurrency, { sign: true })}</span>}
          </div>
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
      {hasMore && <div ref={sentinel} aria-hidden className="h-px" />}
    </>
  )
}
