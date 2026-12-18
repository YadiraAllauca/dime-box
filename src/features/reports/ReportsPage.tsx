import { clsx } from 'clsx'
import { format } from 'date-fns'
import { ChartColumn, ChartLine, ChartPie } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { Screen } from '@/ui/primitives'
import { BalanceTab } from './BalanceTab'
import { CategoriesTab, type Scope } from './CategoriesTab'
import { MonthsTab } from './MonthsTab'
import type { Flow } from './parts'

const TABS = [
  { value: 'balance', label: 'Balance', Icon: ChartLine },
  { value: 'categories', label: 'Categories', Icon: ChartPie },
  { value: 'months', label: 'Months', Icon: ChartColumn },
] as const
type Tab = (typeof TABS)[number]['value']

const oneOf = <T extends string>(value: string | null, options: readonly T[], fallback: T): T => (options as readonly string[]).includes(value ?? '') ? (value as T) : fallback

/**
 * Three views of the same money, one question each: how much there is (Balance), where it went
 * (Categories) and how each month compares (Months). They drill into each other: a month of the
 * balance opens Months, a month there opens its categories, a category opens its transactions under the ring.
 * The view lives in the URL, so going back from a transaction returns to the same place.
 */
export function ReportsPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const tab = oneOf<Tab>(params.get('tab'), ['balance', 'categories', 'months'], 'categories')
  const flow = oneOf<Flow>(params.get('flow'), ['expense', 'income'], 'expense')
  const scope = oneOf<Scope>(params.get('scope'), ['month', 'year'], 'month')
  const at = params.get('at')
  const categoryId = tab === 'categories' ? (params.get('category') ?? undefined) : undefined
  const [today] = useState(() => new Date())
  const cursor = useMemo(() => {
    const m = /^(\d{4})-(\d{2})$/.exec(at ?? '')
    return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1) : today
  }, [at, today])

  /** Changes part of the view. `push` adds a history entry, so "back" undoes a drill-down. */
  const update = useCallback(
    (patch: Record<string, string | null>, push = false) =>
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          for (const [k, v] of Object.entries(patch)) {
            if (v === null) next.delete(k)
            else next.set(k, v)
          }
          return next
        },
        { replace: !push },
      ),
    [setParams],
  )
  const month = (d: Date) => format(d, 'yyyy-MM')
  /** Opening a category is a drill-down; switching to another one while it is open is not. */
  const openCategory = useCallback((id: string) => update({ category: id }, categoryId === undefined), [update, categoryId])
  const closeCategory = useCallback(() => navigate(-1), [navigate])

  return (
    <Screen title="Reports">
      <div role="tablist" aria-label="Report" className="grid grid-cols-3 rounded-full bg-surface p-1">
        {TABS.map(({ value, label, Icon }) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={tab === value}
            onClick={() => update({ tab: value, category: null })}
            className={clsx('flex h-11 items-center justify-center gap-1.5 rounded-full text-[13px] font-semibold', tab === value ? 'bg-ink text-white' : 'text-muted')}
          >
            <Icon className="size-[18px]" aria-hidden />
            {label}
          </button>
        ))}
      </div>

      {tab === 'balance' && <BalanceTab onOpenMonth={(d) => update({ tab: 'months', at: month(d) }, true)} />}
      {tab === 'categories' && (
        <CategoriesTab
          flow={flow}
          onFlow={(f) => update({ flow: f })}
          scope={scope}
          onScope={(s) => update({ scope: s })}
          cursor={cursor}
          onCursor={(d) => update({ at: month(d) })}
          categoryId={categoryId}
          onOpenCategory={openCategory}
          onCloseCategory={closeCategory}
        />
      )}
      {tab === 'months' && (
        <MonthsTab
          flow={flow}
          onFlow={(f) => update({ flow: f })}
          cursor={cursor}
          onCursor={(d) => update({ at: month(d) })}
          onOpenMonth={(d) => update({ tab: 'categories', scope: 'month', at: month(d), category: null }, true)}
        />
      )}
    </Screen>
  )
}
