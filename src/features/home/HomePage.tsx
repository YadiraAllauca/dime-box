import { format } from 'date-fns'
import { ArrowDownLeft, ArrowUpRight, Camera, ImagePlus, Inbox, Loader2, Mic } from 'lucide-react'
import { useScreenshotPicker } from '@/features/screenshot/useScreenshotPicker'
import { useState } from 'react'
import { Link } from 'react-router'
import { useBalances, useCaptures, useCategoryMap, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { monthPeriod, totals } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import { STATUS_LABEL } from '@/features/budgets/statusLabels'
import { useBudgetProgress } from '@/features/budgets/useBudgetProgress'
import { TransactionRow } from '@/features/transactions/TransactionRow'
import { BigAmount, Empty } from '@/ui/primitives'

export function HomePage() {
  const settings = useSettings()
  const { accounts, total } = useBalances()
  const [month] = useState(() => monthPeriod(Date.now()))
  const monthTxs = useTransactions(month)
  const recent = useTransactions().slice(0, 8)
  const categories = useCategoryMap()
  const pending = useCaptures(['pending', 'suggested', 'failed'])
  const atRisk = useBudgetProgress().filter((p) => p.status !== 'ok')
  const accountMap = new Map(accounts.map((a) => [a.id, a]))
  const m = totals(monthTxs)
  const shot = useScreenshotPicker()
  const currency = settings.baseCurrency
  const initial = (settings.displayName || 'D').slice(0, 1).toUpperCase()

  return (
    <div className="px-5 pt-6 pb-8">
      <header className="flex items-center justify-between">
        <Link to="/settings" aria-label="Settings" className="grid size-14 place-items-center rounded-full bg-gain-soft text-xl font-bold text-ink">
          {initial}
        </Link>
        <div className="flex gap-2">
        {shot.input}
        <button type="button" onClick={shot.openCamera} disabled={shot.preparing} aria-label="Take a photo" className={round}>
          <Camera className="size-5" />
        </button>
        <button type="button" onClick={shot.open} disabled={shot.preparing} aria-label="Add a screenshot" className={round}>
          {shot.preparing ? <Loader2 className="size-5 animate-spin" /> : <ImagePlus className="size-5" />}
        </button>
        <Link to="/voice" aria-label="Voice entry" className={round}>
          <Mic className="size-5" />
        </Link>
        <Link
          to="/capture"
          aria-label={`Inbox, ${pending.length} to review`}
          className={`relative ${round}`}
        >
          <Inbox className="size-5" />
          {pending.length > 0 && (
            <span className="absolute -top-1.5 -right-1.5 grid min-w-6 place-items-center rounded-full bg-loss px-1.5 text-xs font-bold text-white">
              {pending.length}
            </span>
          )}
        </Link>
        </div>
      </header>

      <p className="mt-8 text-[15px] text-muted">Total balance</p>
      <BigAmount minor={total} currency={currency} className="block text-[44px] leading-tight" muted="text-muted" />

      <div className="mt-6 grid grid-cols-2 gap-2.5">
        <Link to="/new?type=expense" className="flex h-[72px] items-center gap-3 rounded-full bg-accent p-2 pr-4 font-semibold">
          <span className="grid size-14 place-items-center rounded-full bg-surface">
            <ArrowUpRight className="size-6" />
          </span>
          Expense
        </Link>
        <Link to="/new?type=income" className="flex h-[72px] items-center gap-3 rounded-full bg-gain-soft p-2 pr-4 font-semibold">
          <span className="grid size-14 place-items-center rounded-full bg-surface">
            <ArrowDownLeft className="size-6" />
          </span>
          Income
        </Link>
      </div>

      <Link to="/reports" className="mt-3 flex items-center justify-between rounded-tile bg-surface px-5 py-4">
        <span className="text-sm text-muted">{format(month.start, 'MMMM')}</span>
        <span className="flex gap-4 text-sm font-semibold tabular-nums">
          <span className="text-gain">{formatMoney(m.income, currency, { sign: true })}</span>
          <span className="text-loss">{formatMoney(-m.expense, currency)}</span>
        </span>
      </Link>

      {pending.length > 0 && (
        <Link to="/capture" className="mt-3 flex items-center justify-between rounded-tile bg-gain-tint px-5 py-4">
          <span className="text-sm">
            {pending.length} {pending.length === 1 ? 'message needs' : 'messages need'} your review
          </span>
          <span className="rounded-full bg-ink px-3 py-1 text-xs font-bold text-white">Review</span>
        </Link>
      )}

      {atRisk.length > 0 && (
        <section className="mt-3 rounded-tile bg-surface p-4" aria-label="Budgets at risk">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Budgets at risk</h2>
            <Link to="/budgets" className="text-sm font-medium text-muted">See all</Link>
          </div>
          <ul className="mt-2 space-y-2">
            {atRisk.slice(0, 3).map((p) => {
              const status = STATUS_LABEL[p.status]
              const Icon = status.icon
              const name = categories.get(p.budget.categoryId)?.name ?? 'Category'
              return (
                <li key={p.budget.id} className="flex items-center gap-3 text-sm">
                  <Icon className={`size-5 shrink-0 ${status.className}`} aria-hidden />
                  <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                  <span className={`font-semibold tabular-nums ${status.className}`}>
                    {p.remaining < 0 ? `${formatMoney(-p.remaining, currency)} over` : `${formatMoney(p.remaining, currency)} left`}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="mt-9 flex items-baseline justify-between">
        <h2 className="text-[28px] font-semibold tracking-tight">Transactions</h2>
        <Link to="/transactions" className="text-sm font-medium text-muted">
          See all
        </Link>
      </div>
      <div className="mt-2">
        {recent.length === 0 ? (
          <Empty title="No transactions yet">Add your first expense or income with the buttons above.</Empty>
        ) : (
          recent.map((tx) => (
            <TransactionRow
              key={tx.id}
              tx={tx}
              category={tx.categoryId ? categories.get(tx.categoryId) : undefined}
              account={accountMap.get(tx.accountId)}
              toAccount={tx.toAccountId ? accountMap.get(tx.toAccountId) : undefined}
              currency={currency}
            />
          ))
        )}
      </div>
    </div>
  )
}

const round = 'grid size-12 place-items-center rounded-full bg-surface disabled:opacity-60'
