import { clsx } from 'clsx'
import { ArrowLeft, ArrowUpDown, CalendarDays, Check, ChevronRight, CircleDollarSign, Search, Sparkles, Tag, Wallet, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useAccounts, useCategoryMap } from '@/db/hooks'
import { formatMoney } from '@/domain/money'
import { activeFilterCount, amountHistogram, amountSteps, applyTxFilter, countBy, NO_FILTER, type PeriodPreset, type TxFilter, type TxSort } from '@/domain/txFilter'
import type { Transaction } from '@/domain/types'
import { ACCOUNT_KINDS } from '@/features/accounts/accountKinds'
import { CategoryIcon } from '@/ui/CategoryIcon'
import { categoryFill } from '@/ui/categoryColors'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { Button, inputClass } from '@/ui/primitives'

interface Props {
  open: boolean
  onClose: () => void
  value: TxFilter
  onApply: (filter: TxFilter) => void
  /** The transactions the filters narrow down (already matching the search text and type). */
  txs: readonly Transaction[]
  currency: string
}

/** Bottom sheet with the transaction filters. Changes are a draft until "Show results"; closing it discards them. */
export function FilterSheet(props: Props) {
  const { open, onClose } = props
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Tap outside or Back closes it (light dismiss).
      {...{ closedby: 'any' }}
      aria-label="Filters"
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[32px] bg-paper p-0 text-ink backdrop:bg-ink/40"
    >
      {/* Mounted only while open, so the draft starts from the applied filters every time. */}
      {open && <SheetBody {...props} />}
    </dialog>
  )
}

const PERIODS: Array<{ value: PeriodPreset; label: string }> = [
  { value: 'any', label: 'Any' },
  { value: 'month', label: 'Month' },
  { value: '3m', label: '3 mo' },
  { value: 'year', label: 'Year' },
  { value: 'custom', label: 'Custom' },
]

const SORTS: Array<{ value: TxSort; label: string }> = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'highest', label: 'Highest' },
  { value: 'lowest', label: 'Lowest' },
]

interface Option {
  id: string
  name: string
  icon: string | undefined
  fill?: string
  count: number
}

function SheetBody({ onClose, value, onApply, txs, currency }: Props) {
  const [draft, setDraft] = useState(value)
  const [view, setView] = useState<'main' | 'category' | 'account'>('main')
  const [now] = useState(() => Date.now())
  const set = (patch: Partial<TxFilter>) => setDraft((d) => ({ ...d, ...patch }))
  const categories = useCategoryMap()
  const accounts = useAccounts(true, true)

  const categoryOptions = useMemo(() => {
    const counts = countBy(txs, (t) => [t.categoryId])
    return [...categories.values()].map((c): Option => ({ id: c.id, name: c.name, icon: c.icon, fill: categoryFill(c), count: counts.get(c.id) ?? 0 }))
  }, [txs, categories])
  const accountOptions = useMemo(() => {
    const counts = countBy(txs, (t) => [t.accountId, t.toAccountId])
    return accounts.map((a): Option => ({ id: a.id, name: a.name, icon: ACCOUNT_KINDS.find((k) => k.value === a.kind)?.icon, count: counts.get(a.id) ?? 0 }))
  }, [txs, accounts])

  const results = useMemo(() => applyTxFilter(txs, draft, now).length, [txs, draft, now])
  const active = activeFilterCount(draft)
  const names = (options: Option[], ids: readonly string[]) =>
    ids.length === 0 ? 'Any' : options.filter((o) => ids.includes(o.id)).map((o) => o.name).join(', ') || `${ids.length} picked`

  if (view !== 'main') {
    const isCategory = view === 'category'
    const key = isCategory ? 'categoryIds' : 'accountIds'
    return (
      <PickList
        title={isCategory ? 'Category' : 'Account'}
        options={isCategory ? categoryOptions : accountOptions}
        selected={draft[key]}
        onChange={(ids) => set({ [key]: ids })}
        onBack={() => setView('main')}
        onClose={onClose}
      />
    )
  }

  return (
    <div className="flex max-h-[90dvh] flex-col p-5 pb-safe">
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Filters</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-surface">
          <X className="size-5" />
        </button>
      </div>
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1">
        <Label icon={<CalendarDays className="size-4" />}>Period</Label>
        <Pills label="Period" options={PERIODS} value={draft.period} onChange={(period) => set({ period })} />
        {draft.period === 'custom' && (
          <div className="mt-2 grid grid-cols-2 gap-2">
            <DateField clearable placeholder="From" value={draft.from === undefined ? '' : toDateInput(draft.from)} onChange={(v) => set({ from: v ? fromDateInput(v, 'start') : undefined })} />
            <DateField clearable placeholder="To" value={draft.to === undefined ? '' : toDateInput(draft.to)} onChange={(v) => set({ to: v ? fromDateInput(v, 'end') : undefined })} />
          </div>
        )}

        <div className="mt-4 rounded-tile bg-surface px-4">
          <NavRow icon={<Tag className="size-[18px]" />} label="Category" value={names(categoryOptions, draft.categoryIds)} set={draft.categoryIds.length > 0} onClick={() => setView('category')} />
          <NavRow icon={<Wallet className="size-[18px]" />} label="Account" value={names(accountOptions, draft.accountIds)} set={draft.accountIds.length > 0} onClick={() => setView('account')} />
        </div>

        <AmountRange txs={txs} currency={currency} min={draft.amountMin} max={draft.amountMax} onChange={(amountMin, amountMax) => set({ amountMin, amountMax })} />

        <Label icon={<ArrowUpDown className="size-4" />}>Sort</Label>
        <Pills label="Sort" options={SORTS} value={draft.sort} onChange={(sort) => set({ sort })} />

        <button
          type="button"
          role="switch"
          aria-checked={draft.capturedOnly}
          onClick={() => set({ capturedOnly: !draft.capturedOnly })}
          className="mt-4 flex w-full items-center gap-3 rounded-tile bg-surface px-4 py-3 text-left"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-ink">
            <Sparkles className="size-[18px]" />
          </span>
          <span className="min-w-0 flex-1 text-[15px] font-semibold">Captured only</span>
          <span className={clsx('relative h-7 w-12 shrink-0 rounded-full transition-colors', draft.capturedOnly ? 'bg-ink' : 'bg-line')} aria-hidden>
            <span className={clsx('absolute top-1 size-5 rounded-full bg-surface transition-all', draft.capturedOnly ? 'left-6' : 'left-1')} />
          </span>
        </button>
      </div>
      <div className="mt-4 mb-1 flex gap-2">
        <Button variant="ghost" disabled={active === 0 && draft.sort === 'newest'} onClick={() => setDraft(NO_FILTER)} className="h-13 px-5">
          Clear all{active > 0 && ` (${active})`}
        </Button>
        <Button onClick={() => onApply(draft)} className="h-13 flex-1">
          Show {results} {results === 1 ? 'result' : 'results'}
        </Button>
      </div>
    </div>
  )
}

function Label({ icon, children, aside }: { icon: ReactNode; children: ReactNode; aside?: ReactNode }) {
  return (
    <p className="mt-4 mb-2 flex items-center gap-1.5 text-sm font-semibold">
      <span className="text-muted" aria-hidden>
        {icon}
      </span>
      {children}
      {aside && <span className="ml-auto font-medium text-muted tabular-nums">{aside}</span>}
    </p>
  )
}

/** One choice out of a few, as pills sharing the width. */
function Pills<T extends string>({ label, options, value, onChange }: { label: string; options: ReadonlyArray<{ value: T; label: string }>; value: T; onChange: (v: T) => void }) {
  return (
    <fieldset className="flex rounded-full bg-surface p-1">
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx('min-w-0 flex-1 rounded-full py-2 text-center text-[13px] font-semibold whitespace-nowrap', value === o.value ? 'bg-ink text-white' : 'text-muted')}
        >
          {o.label}
        </button>
      ))}
    </fieldset>
  )
}

function NavRow({ icon, label, value, set, onClick }: { icon: ReactNode; label: string; value: string; set: boolean; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="flex w-full items-center gap-3 border-b border-line py-3 text-left last:border-b-0">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-chip" aria-hidden>
        {icon}
      </span>
      <span className="text-[15px] font-semibold">{label}</span>
      <span className={clsx('min-w-0 flex-1 truncate text-right text-sm', set ? 'font-semibold' : 'text-muted')}>{value}</span>
      <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
    </button>
  )
}

/**
 * Amount filter: how the amounts are spread, with a two-thumb slider under it.
 * The slider moves between round stops; a thumb left at its end leaves that side open.
 */
function AmountRange({
  txs,
  currency,
  min,
  max,
  onChange,
}: {
  txs: readonly Transaction[]
  currency: string
  min: number | undefined
  max: number | undefined
  onChange: (min: number | undefined, max: number | undefined) => void
}) {
  const steps = useMemo(() => amountSteps(txs.map((t) => t.amount)), [txs])
  const bars = useMemo(() => amountHistogram(txs.map((t) => t.amount), steps), [txs, steps])
  const last = steps.length - 1
  if (last < 1) return null

  // The stop each bound sits on (bounds set against another search may fall between stops).
  const lo = min === undefined ? 0 : Math.min(Math.max(steps.findLastIndex((s) => s <= min), 0), last - 1)
  const hiFound = max === undefined ? last : steps.findIndex((s) => s >= max)
  const hi = Math.max(hiFound === -1 ? last : hiFound, lo + 1)
  const move = (nextLo: number, nextHi: number) => onChange(nextLo === 0 ? undefined : steps[nextLo], nextHi === last ? undefined : steps[nextHi])
  const money = (i: number) => formatMoney(steps[i]!, currency)
  const tallest = Math.max(...bars, 1)
  // Layout only (not money math): where a stop sits along the track, between the thumbs' resting ends.
  const at = (i: number) => `calc(0.875rem + (100% - 1.75rem) * ${i / last})`
  const summary = lo === 0 && hi === last ? 'Any' : lo === 0 ? `Up to ${money(hi)}` : hi === last ? `From ${money(lo)}` : `${money(lo)} – ${money(hi)}`

  return (
    <>
      <Label icon={<CircleDollarSign className="size-4" />} aside={summary}>
        Amount
      </Label>
      <div className="rounded-tile bg-surface px-3 pt-4 pb-3">
        <div className="flex h-16 items-end gap-[3px] px-3.5" aria-hidden>
          {bars.map((count, i) => (
            <span
              // eslint-disable-next-line react/no-array-index-key -- bars are positional
              key={i}
              className={clsx('min-h-0.5 flex-1 rounded-t-sm', i >= lo && i < hi ? 'bg-ink' : 'bg-line')}
              style={{ height: `${(count / tallest) * 100}%` }}
            />
          ))}
        </div>
        <div className="range-dual">
          <span className="absolute inset-x-3.5 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-line" aria-hidden />
          <span className="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-ink" style={{ left: at(lo), right: `calc(100% - ${at(hi)})` }} aria-hidden />
          <input
            type="range"
            aria-label="Minimum amount"
            aria-valuetext={money(lo)}
            min={0}
            max={last}
            value={lo}
            onChange={(e) => move(Math.min(Number(e.target.value), hi - 1), hi)}
          />
          <input
            type="range"
            aria-label="Maximum amount"
            aria-valuetext={money(hi)}
            min={0}
            max={last}
            value={hi}
            onChange={(e) => move(lo, Math.max(Number(e.target.value), lo + 1))}
          />
        </div>
        <div className="mt-1 flex justify-between px-1 text-xs text-muted tabular-nums">
          <span>{money(0)}</span>
          <span>{money(last)}</span>
        </div>
      </div>
    </>
  )
}

/** Second level of the sheet: tick any number of categories or accounts. Changes go straight to the draft. */
function PickList({
  title,
  options,
  selected,
  onChange,
  onBack,
  onClose,
}: {
  title: string
  options: Option[]
  selected: readonly string[]
  onChange: (ids: string[]) => void
  onBack: () => void
  onClose: () => void
}) {
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()
  // Most used first; the ones with nothing to show are left out unless already ticked.
  const shown = options
    .filter((o) => (o.count > 0 || selected.includes(o.id)) && o.name.toLowerCase().includes(q))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
  const toggle = (id: string) => onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id])

  return (
    <div className="flex h-[90dvh] flex-col p-5 pb-safe">
      <div className="mb-4 flex items-center gap-3">
        <button type="button" onClick={onBack} aria-label="Back to filters" className="grid size-10 place-items-center rounded-full bg-surface">
          <ArrowLeft className="size-5" />
        </button>
        <h2 className="flex-1 text-center text-xl font-semibold">{title}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-surface">
          <X className="size-5" />
        </button>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input type="search" enterKeyHint="search" className={`${inputClass} pl-12`} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search" aria-label={`Search ${title.toLowerCase()}`} />
      </div>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {shown.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted">Nothing here.</p>
        ) : (
          <ul className="rounded-card bg-surface px-4">
            {shown.map((o) => {
              const on = selected.includes(o.id)
              return (
                <li key={o.id} className="border-b border-line last:border-b-0">
                  <button type="button" aria-pressed={on} onClick={() => toggle(o.id)} className="flex w-full items-center gap-3 py-3 text-left">
                    <span className={clsx('grid size-9 shrink-0 place-items-center rounded-full text-ink', !o.fill && 'bg-gain-soft')} style={o.fill ? { backgroundColor: o.fill } : undefined}>
                      <CategoryIcon name={o.icon} className="size-[18px]" />
                    </span>
                    <span className="min-w-0 flex-1 truncate font-medium">{o.name}</span>
                    <span className="text-sm text-muted tabular-nums">{o.count}</span>
                    <span className={clsx('grid size-6 shrink-0 place-items-center rounded-lg border-2', on ? 'border-ink bg-ink text-white' : 'border-line')} aria-hidden>
                      {on && <Check className="size-4" strokeWidth={3} />}
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
      <div className="mt-4 mb-1 flex gap-2">
        <Button variant="ghost" disabled={selected.length === 0} onClick={() => onChange([])} className="h-13 px-5">
          Clear{selected.length > 0 && ` (${selected.length})`}
        </Button>
        <Button onClick={onBack} className="h-13 flex-1">
          Done
        </Button>
      </div>
    </div>
  )
}
