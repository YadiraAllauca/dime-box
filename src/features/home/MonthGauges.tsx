import { ArrowDownLeft, ArrowUpRight, Wallet } from 'lucide-react'
import { monthShares, type Totals } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { Gauge } from '@/ui/Gauge'

/**
 * The month in three gauges, all measured against the income: what came in, how much of it was
 * spent, and what is left of it. The last one turns red and shows the gap when more was spent
 * than earned. Each opens its report on that month (`at`, as `2026-12`).
 */
export function MonthGauges({ totals, currency, month, at }: { totals: Totals; currency: string; month: string; at: string }) {
  const s = monthShares(totals)
  return (
    <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-card bg-surface px-2 py-4">
      <Gauge to={`/reports?tab=categories&flow=income&scope=month&at=${at}`} label="Income" describe={`Income in ${month}`} amount={formatMoney(totals.income, currency)} share={s.income} color="var(--color-gain)" Icon={ArrowDownLeft} />
      <Gauge to={`/reports?tab=categories&flow=expense&scope=month&at=${at}`} label="Expenses" describe={`Expenses in ${month}`} amount={formatMoney(totals.expense, currency)} share={s.spent} color="var(--color-accent-ink)" Icon={ArrowUpRight} />
      <Gauge to={`/reports?tab=months&at=${at}`} label="Left" describe={`Left in ${month}`} amount={formatMoney(totals.net, currency)} share={s.left} color={s.over ? 'var(--color-loss)' : 'var(--color-ink)'} Icon={Wallet} loss={s.over} />
    </div>
  )
}
