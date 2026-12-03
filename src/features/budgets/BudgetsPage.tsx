import { clsx } from 'clsx'
import { format } from 'date-fns'
import { CircleAlert, Plus, TriangleAlert } from 'lucide-react'
import { useState } from 'react'
import { useBudgets, useCategoryMap, useCategories } from '@/db/hooks'
import { deleteBudget, saveBudget } from '@/db/repo'
import { useSettings } from '@/db/settings'
import type { BudgetProgress } from '@/domain/ledger'
import { formatMoney, parseAmount } from '@/domain/money'
import type { Budget } from '@/domain/types'
import { categoryFill } from '@/ui/categoryColors'
import { BigAmount, Button, Empty, Field, IconButton, IconTile, inputClass, Screen } from '@/ui/primitives'
import { STATUS_LABEL } from './statusLabels'
import { useBudgetProgress } from './useBudgetProgress'

export function BudgetsPage() {
  const { baseCurrency } = useSettings()
  const budgets = useBudgets()
  const categories = useCategories()
  const categoryMap = useCategoryMap()
  const rows = useBudgetProgress()
  const [adding, setAdding] = useState(false)
  const [monthLabel] = useState(() => format(Date.now(), 'MMMM'))

  const free = categories.filter((c) => c.kind === 'expense' && !c.archived && !budgets.some((b) => b.categoryId === c.id))
  const monthly = rows.filter((p) => p.budget.period === 'monthly')
  const limit = monthly.reduce((s, p) => s + p.budget.limit, 0)
  const spent = monthly.reduce((s, p) => s + p.spent, 0)
  const over = rows.filter((p) => p.status === 'over').length
  const warning = rows.filter((p) => p.status === 'warning').length

  return (
    <Screen
      title="Budgets"
      action={
        <IconButton label="New budget" onClick={() => setAdding(true)} disabled={free.length === 0}>
          <Plus className="size-5" />
        </IconButton>
      }
    >
      {monthly.length > 0 && (
        <section className="rounded-card bg-accent-soft p-5" aria-label="This month">
          <p className="text-sm text-ink/70">{monthLabel} budgets</p>
          <BigAmount minor={limit - spent} currency={baseCurrency} className="block text-[36px] leading-tight" muted="text-ink/45" />
          <p className="text-sm text-ink/70">
            {limit - spent >= 0 ? 'left' : 'over'} of {formatMoney(limit, baseCurrency)}, {formatMoney(spent, baseCurrency)} spent
          </p>
          <div className="mt-4 h-3 overflow-hidden rounded-full bg-surface/70" aria-hidden>
            <div className={clsx('h-full rounded-full', spent > limit ? 'bg-loss' : 'bg-accent-ink')} style={{ width: `${Math.min(100, limit ? (spent / limit) * 100 : 0)}%` }} />
          </div>
          {(over > 0 || warning > 0) && (
            <p className="mt-3 flex gap-4 text-sm font-semibold">
              {over > 0 && <span className="flex items-center gap-1 text-loss"><CircleAlert className="size-4" aria-hidden /> {over} over</span>}
              {warning > 0 && <span className="flex items-center gap-1 text-accent-ink"><TriangleAlert className="size-4" aria-hidden /> {warning} almost there</span>}
            </p>
          )}
        </section>
      )}

      {adding && (
        <div className="mt-4">
          <BudgetForm categories={free} onDone={() => setAdding(false)} currency={baseCurrency} />
        </div>
      )}

      <div className="mt-4 space-y-3">
        {rows.length === 0 && !adding && (
          <Empty title="No budgets yet">
            Set a monthly limit for a category to see how much is left. You'll get an alert at 80% and when you go over.
            <Button variant="gain" className="mt-4 w-full" onClick={() => setAdding(true)}>New budget</Button>
          </Empty>
        )}
        {rows.map((p) => (
          <BudgetCard
            key={p.budget.id}
            progress={p}
            name={categoryMap.get(p.budget.categoryId)?.name ?? 'Deleted category'}
            fill={categoryFill(categoryMap.get(p.budget.categoryId))}
            icon={categoryMap.get(p.budget.categoryId)?.icon}
            currency={baseCurrency}
          />
        ))}
      </div>
    </Screen>
  )
}

function BudgetCard({ progress: p, name, fill, icon, currency }: { progress: BudgetProgress; name: string; fill: string; icon: string | undefined; currency: string }) {
  const status = STATUS_LABEL[p.status]
  const StatusIcon = status.icon
  return (
    <div className={clsx('rounded-card bg-surface p-4', p.status === 'over' && 'ring-2 ring-loss/40')}>
      <div className="flex items-center gap-4">
        <IconTile icon={icon} fill={fill} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{name}</p>
          <p className="text-sm text-muted">
            {formatMoney(p.spent, currency)} of {formatMoney(p.budget.limit, currency)} {p.budget.period === 'monthly' ? 'this month' : 'this year'}
          </p>
        </div>
        <button
          type="button"
          className="text-sm font-medium text-muted"
          onClick={() => confirm(`Remove the ${name} budget?`) && deleteBudget(p.budget.id)}
        >
          Remove
        </button>
      </div>
      <div className="mt-3 h-3 overflow-hidden rounded-full stripes" aria-hidden>
        <div
          className={clsx('h-full rounded-full', p.status === 'over' ? 'bg-loss' : p.status === 'warning' ? 'bg-accent-ink' : 'bg-gain')}
          style={{ width: `${Math.min(100, p.ratio * 100)}%` }}
        />
      </div>
      <div className="mt-2 flex items-center justify-between text-sm font-semibold">
        <span className={clsx(p.remaining < 0 && 'text-loss')}>
          {p.remaining >= 0 ? `${formatMoney(p.remaining, currency)} left` : `${formatMoney(-p.remaining, currency)} over`}
        </span>
        <span className={clsx('flex items-center gap-1', status.className)}>
          <StatusIcon className="size-4" aria-hidden /> {status.label}
        </span>
      </div>
    </div>
  )
}

function BudgetForm({ categories, onDone, currency }: { categories: ReturnType<typeof useCategories>; onDone: () => void; currency: string }) {
  const [categoryId, setCategoryId] = useState(categories[0]?.id ?? '')
  const [limit, setLimit] = useState('')
  const [period, setPeriod] = useState<Budget['period']>('monthly')
  const [error, setError] = useState<string>()

  async function submit() {
    const value = parseAmount(limit)
    if (!value || value <= 0) return setError('Enter a limit above zero.')
    await saveBudget({ categoryId, limit: value, period })
    onDone()
  }

  return (
    <div className="space-y-4 rounded-card bg-surface p-5">
      <Field label="Category">
        <select className={inputClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>
      </Field>
      <Field label={`Limit (${currency})`}>
        <input className={inputClass} inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="300.00" />
      </Field>
      <Field label="Period">
        <select className={inputClass} value={period} onChange={(e) => setPeriod(e.target.value as Budget['period'])}>
          <option value="monthly">Monthly</option>
          <option value="yearly">Yearly</option>
        </select>
      </Field>
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button variant="ink" onClick={submit}>Save budget</Button>
      </div>
    </div>
  )
}
