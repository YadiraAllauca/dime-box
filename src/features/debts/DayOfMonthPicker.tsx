import { clsx } from 'clsx'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { inputClass } from '@/ui/primitives'

/**
 * Day of the month (1–`max`) as a calendar-style grid instead of a long select.
 * `''` means no fixed day. The grid opens inline under the button.
 */
export function DayOfMonthPicker({
  id,
  value,
  onChange,
  max = 28,
  emptyLabel = 'Any day',
  legend = 'Payment day',
}: {
  id?: string
  value: string
  onChange: (v: string) => void
  /** Last day offered. Past 28, shorter months use their last day. */
  max?: 28 | 31
  emptyLabel?: string
  legend?: string
}) {
  const [open, setOpen] = useState(false)
  const days = Array.from({ length: max }, (_, i) => i + 1)
  const pick = (v: string) => {
    onChange(v)
    setOpen(false)
  }
  return (
    <div>
      <button
        id={id}
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-grid`}
        onClick={() => setOpen((o) => !o)}
        className={clsx(inputClass, 'flex items-center justify-between text-left', open && 'border-ink')}
      >
        <span className={value ? undefined : 'text-muted'}>{value ? `Day ${value}` : emptyLabel}</span>
        <ChevronDown className={clsx('size-4 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <fieldset id={`${id}-grid`} className="absolute right-0 left-0 z-10 mt-2 rounded-tile border border-line bg-surface p-3 shadow-lg">
          <legend className="sr-only">{legend}</legend>
          <div className="grid grid-cols-7 gap-1">
            {days.map((d) => (
              <button
                key={d}
                type="button"
                aria-pressed={value === String(d)}
                onClick={() => pick(String(d))}
                className={clsx(
                  'grid aspect-square place-items-center rounded-full text-sm font-semibold tabular-nums focus-visible:outline-2 focus-visible:outline-ink',
                  value === String(d) ? 'bg-ink text-white' : 'active:bg-chip',
                )}
              >
                {d}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => pick('')}
            className={clsx('mt-2 flex w-full items-center justify-center gap-2 rounded-full py-2 text-sm font-semibold', value === '' ? 'bg-chip' : 'text-muted')}
          >
            <CalendarDays className="size-4" aria-hidden /> {emptyLabel}
          </button>
        </fieldset>
      )}
    </div>
  )
}
