import { addMonths, differenceInCalendarDays, eachDayOfInterval, endOfDay, endOfMonth, format, min, startOfMonth, subMonths } from 'date-fns'
import { ChevronRight } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useAccounts, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { balanceHistory } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import type { Account, Transaction } from '@/domain/types'
import { BalanceLine, type LineMonth } from './BalanceLine'
import { Delta, heroClass, rowClass } from './parts'

const MONTHS = 6

/** What the user has in total, day by day over the last six months, and where each month ended. */
export function BalanceTab({ onOpenMonth }: { onOpenMonth: (month: Date) => void }) {
  const { baseCurrency: currency } = useSettings()
  const accounts = useAccounts(false, true)
  const txs = useTransactions()
  const [now] = useState(() => new Date())

  const { points, months } = useMemo(() => history(accounts, txs, now), [accounts, txs, now])

  const current = months.at(-1)!

  return (
    <>
      <section className="mt-3 rounded-card bg-surface p-5" aria-label="Balance">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className={heroClass}>{formatMoney(current.value, currency)}</p>
            <p className="text-sm text-muted">{format(now, 'MMM d, yyyy')}</p>
          </div>
          {/* The change needs its range next to it: it is this month so far, not the whole chart. */}
          <p className="flex shrink-0 flex-col items-end">
            <Delta minor={current.change} currency={currency} />
            {current.change !== 0 && <span className="text-xs text-muted">in {format(now, 'MMMM')}</span>}
          </p>
        </div>
        <BalanceLine points={points} months={months} currency={currency} onSelect={(i) => onOpenMonth(months[i]!.start)} />
      </section>

      <section className="mt-3 rounded-card bg-surface px-5 pt-5 pb-2">
        <h2 className="font-bold">Month</h2>
        {[...months].reverse().map((m) => (
          <button key={m.key} type="button" className={rowClass} onClick={() => onOpenMonth(m.start)}>
            <span className="min-w-0 flex-1 truncate font-medium">{format(m.start, 'MMM yyyy')}</span>
            <Delta minor={m.change} currency={currency} />
            <span className="font-bold tabular-nums">{formatMoney(m.value, currency)}</span>
            <ChevronRight className="size-[18px] shrink-0 text-muted" aria-hidden />
          </button>
        ))}
      </section>
    </>
  )
}

function history(accounts: readonly Account[], txs: readonly Transaction[], now: Date) {
  const first = startOfMonth(subMonths(now, MONTHS - 1))
  const days = eachDayOfInterval({ start: first, end: now }).map((d) => endOfDay(d).getTime())
  // One extra moment before the first day: where the month before ended, to say how the first month moved.
  const [before = 0, ...points] = balanceHistory(accounts, txs, [first.getTime() - 1, ...days])
  const months: Array<LineMonth & { start: Date; change: number }> = []
  let prev = before
  for (let k = 0; k < MONTHS; k++) {
    const start = addMonths(first, k)
    const end = min([endOfMonth(start), now])
    const value = points[differenceInCalendarDays(end, first)] ?? prev
    months.push({ key: format(start, 'yyyy-MM'), start, label: format(start, 'MMM'), days: differenceInCalendarDays(end, start) + 1, value, change: value - prev })
    prev = value
  }
  return { points, months }
}
