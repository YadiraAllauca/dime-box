import { clsx } from 'clsx'
import { CalendarDays, ChevronDown } from 'lucide-react'
import { useState } from 'react'
import { inputClass } from '@/ui/primitives'

const DAYS = Array.from({ length: 28 }, (_, i) => i + 1)

/**
 * Day of the month (1–28) as a calendar-style grid instead of a 29-item select.
 * `''` means no fixed day. The grid opens inline under the button.
 */
export function DayPicker({ id, value, onChange }: { id?: string; value: string; onChange: (v: string) => void }) {
  const [open, setOpen] = useState(false)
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
        <span className={value ? undefined : 'text-muted'}>{value ? `Day ${value}` : 'Any day'}</span>
        <ChevronDown className={clsx('size-4 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && (
        <fieldset id={`${id}-grid`} className="absolute right-0 left-0 z-10 mt-2 rounded-tile border border-line bg-surface p-3 shadow-lg">
          <legend className="sr-only">Payment day</legend>
          <div className="grid grid-cols-7 gap-1">
            {DAYS.map((d) => (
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
            <CalendarDays className="size-4" aria-hidden /> Any day
          </button>
        </fieldset>
      )}
    </div>
  )
}
