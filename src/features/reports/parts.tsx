import { clsx } from 'clsx'
import { ArrowDown, ArrowDownLeft, ArrowUp, ArrowUpRight, ChevronLeft, ChevronRight } from 'lucide-react'
import { formatMoney } from '@/domain/money'

export type Flow = 'expense' | 'income'

/** Two-icon switch between money in and money out. */
export function FlowPill({ flow, onChange }: { flow: Flow; onChange: (f: Flow) => void }) {
  const options = [
    { value: 'income', label: 'Income', Icon: ArrowDownLeft, on: 'bg-gain-soft' },
    { value: 'expense', label: 'Expenses', Icon: ArrowUpRight, on: 'bg-accent-soft' },
  ] as const
  return (
    <fieldset className="flex shrink-0 gap-0.5 rounded-full bg-chip p-1">
      <legend className="sr-only">Show</legend>
      {options.map(({ value, label, Icon, on }) => (
        <button
          key={value}
          type="button"
          aria-label={label}
          aria-pressed={flow === value}
          onClick={() => onChange(value)}
          className={clsx('grid h-9 w-10 place-items-center rounded-full', flow === value ? `${on} text-ink` : 'text-muted')}
        >
          <Icon className="size-[18px]" aria-hidden />
        </button>
      ))}
    </fieldset>
  )
}

/** Previous / next around the name of the period shown. */
export function Stepper({ label, onStep }: { label: string; onStep: (dir: 1 | -1) => void }) {
  return (
    <div className="flex shrink-0 items-center rounded-full bg-chip p-1 text-sm font-semibold">
      <button type="button" aria-label="Previous period" onClick={() => onStep(-1)} className="grid size-8 place-items-center rounded-full text-muted">
        <ChevronLeft className="size-[18px]" aria-hidden />
      </button>
      <span className="px-1 tabular-nums">{label}</span>
      <button type="button" aria-label="Next period" onClick={() => onStep(1)} className="grid size-8 place-items-center rounded-full text-muted">
        <ChevronRight className="size-[18px]" aria-hidden />
      </button>
    </div>
  )
}

/** How much a balance moved: an arrow and the amount, green up or red down. Nothing when it didn't move. */
export function Delta({ minor, currency }: { minor: number; currency: string }) {
  if (minor === 0) return null
  const Icon = minor > 0 ? ArrowUp : ArrowDown
  return (
    <span className={clsx('inline-flex shrink-0 items-center gap-0.5 text-xs font-bold tabular-nums', minor > 0 ? 'text-gain-ink' : 'text-loss')}>
      <Icon className="size-3.5" strokeWidth={2.6} aria-hidden />
      <span className="sr-only">{minor > 0 ? 'Up' : 'Down'}</span>
      {formatMoney(Math.abs(minor), currency)}
    </span>
  )
}

export const heroClass = 'text-[28px] leading-tight font-bold tabular-nums'
export const rowClass = 'flex w-full items-center gap-3 border-b border-line py-3.5 text-left last:border-b-0'
