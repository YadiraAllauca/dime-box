import { clsx } from 'clsx'
import { format } from 'date-fns'
import { useEffect, useRef, useState } from 'react'
import { monthKey, type MonthRange } from '@/domain/monthNav'
import { Stepper } from '@/features/reports/parts'

interface Props {
  open: boolean
  onClose: () => void
  /** Start of the month shown on Home. */
  value: number
  range: MonthRange
  onPick: (month: number) => void
}

/** Bottom sheet to jump to any month between the first transaction and today. Picking one closes it. */
export function MonthSheet(props: Props) {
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
      aria-label="Choose a month"
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[32px] bg-paper p-0 text-ink backdrop:bg-ink/40"
    >
      {/* Mounted only while open, so it always starts on the year of the month shown. */}
      {open && <SheetBody {...props} />}
    </dialog>
  )
}

function SheetBody({ value, range, onPick }: Props) {
  const firstYear = new Date(range.first).getFullYear()
  const lastYear = new Date(range.last).getFullYear()
  const [year, setYear] = useState(() => new Date(value).getFullYear())
  return (
    <div className="p-5 pb-8">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-xl font-semibold tracking-tight">Month</h2>
        {/* One year of history needs no way to change the year. */}
        {firstYear < lastYear && <Stepper label={String(year)} onStep={(dir) => setYear((y) => Math.min(Math.max(y + dir, firstYear), lastYear))} />}
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {Array.from({ length: 12 }, (_, i) => {
          const month = new Date(year, i, 1).getTime()
          const selected = month === value
          return (
            <button
              key={i}
              type="button"
              disabled={month < range.first || month > range.last}
              aria-pressed={selected}
              aria-label={format(month, 'MMMM yyyy')}
              aria-current={month === range.last ? 'date' : undefined}
              onClick={() => onPick(month)}
              className={clsx(
                'h-13 rounded-tile text-[15px] font-semibold disabled:opacity-30',
                selected ? 'bg-ink text-white' : 'bg-surface',
                !selected && month === range.last && 'border-2 border-ink',
              )}
            >
              {format(month, 'MMM')}
            </button>
          )
        })}
      </div>
      {value !== range.last && (
        <button type="button" onClick={() => onPick(range.last)} className="mt-4 h-13 w-full rounded-tile bg-surface text-[15px] font-semibold" data-month={monthKey(range.last)}>
          Back to this month
        </button>
      )}
    </div>
  )
}
