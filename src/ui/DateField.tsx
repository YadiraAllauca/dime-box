import { DayPicker } from '@daypicker/react'
import '@daypicker/react/style.css'
import { clsx } from 'clsx'
import { format, isBefore, parseISO, startOfDay } from 'date-fns'
import { CalendarDays, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { toDateInput } from './dateInput'
import { Button, inputClass } from './primitives'

/** Day first, month by name: can't be misread as month/day. */
export const DATE_FORMAT = 'd MMM yyyy'
export const DATE_TIME_FORMAT = 'd MMM yyyy, HH:mm'

type Props = {
  value: string
  onChange: (value: string) => void
  withTime?: boolean
  min?: string
  disabled?: boolean
  /** Show a control to empty the field (optional dates). */
  clearable?: boolean
  placeholder?: string
}

/**
 * Date (or date and time) field that always reads day, month, year.
 * It opens the app's own calendar in a bottom sheet. A date is set by tapping a day;
 * with `withTime` the sheet also has the hour and minute and is confirmed with Apply.
 * `value` is `yyyy-MM-dd`, or `yyyy-MM-ddTHH:mm` with `withTime`. `min` is a `yyyy-MM-dd` day.
 */
export function DateField({ value, onChange, withTime = false, min, disabled = false, clearable = false, placeholder = 'Pick a date' }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(false)

  function close() {
    setOpen(false)
    trigger.current?.focus()
  }

  return (
    <span className="relative block">
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(true)}
        disabled={disabled}
        aria-haspopup="dialog"
        className={clsx(inputClass, 'flex items-center justify-between gap-2 text-left disabled:opacity-60')}
      >
        <span className={clsx('truncate', !value && 'text-muted')}>{value ? format(parseISO(value), withTime ? DATE_TIME_FORMAT : DATE_FORMAT) : placeholder}</span>
        {!(clearable && value) && <CalendarDays className="size-5 shrink-0 text-muted" aria-hidden />}
      </button>
      {clearable && value && !disabled && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear date" className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted">
          <X className="size-5" />
        </button>
      )}
      {open && (
        <CalendarSheet
          value={value}
          min={min}
          withTime={withTime}
          onPick={(v) => {
            onChange(v)
            close()
          }}
          onClose={close}
        />
      )}
    </span>
  )
}

/** Two digits within `0..max`; anything unreadable counts as 0. */
const clampPart = (text: string, max: number) => String(Math.min(max, Math.max(0, Number.parseInt(text, 10) || 0))).padStart(2, '0')

/**
 * Month calendar in a bottom sheet (a modal `<dialog>`: Escape and the back gesture close it).
 * Rendered in `document.body`: fields sit inside a `<label>`, and a tap on the sheet's padding
 * would otherwise count as a tap on the field.
 */
function CalendarSheet({
  value,
  min,
  withTime,
  onPick,
  onClose,
}: {
  value: string
  min?: string
  withTime: boolean
  onPick: (value: string) => void
  onClose: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const initial = value ? parseISO(value) : undefined
  const earliest = min ? parseISO(min) : undefined
  // Date and time is a draft until Apply; a date alone is set by the tap itself.
  const [now] = useState(() => new Date())
  const [day, setDay] = useState(initial)
  const [hour, setHour] = useState(format(initial ?? now, 'HH'))
  const [minute, setMinute] = useState(format(initial ?? now, 'mm'))
  const today = startOfDay(now)
  const todayAllowed = !earliest || !isBefore(today, earliest)

  useEffect(() => {
    const el = dialog.current
    if (!el || el.open) return
    el.showModal()
    // A modal focuses its first control (the month arrows); start on the day instead.
    const start = el.querySelector<HTMLElement>('.rdp-selected button') ?? el.querySelector<HTMLElement>('.rdp-today button:not(:disabled)')
    start?.focus()
  }, [])

  function pickDay(picked: Date) {
    if (withTime) setDay(picked)
    else onPick(toDateInput(picked.getTime()))
  }

  return createPortal(
    <dialog
      ref={dialog}
      aria-label="Pick a date"
      onClose={onClose}
      // A tap on the backdrop closes it too.
      closedby="any"
      className="fixed inset-x-0 top-auto bottom-0 mx-auto w-full max-w-md rounded-t-card bg-surface text-ink shadow-lg backdrop:bg-ink/40"
    >
      <div className="px-5 pt-3 pb-safe">
        <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" aria-hidden />
        <DayPicker
          mode="single"
          showOutsideDays
          weekStartsOn={1}
          selected={day}
          defaultMonth={day ?? earliest}
          disabled={earliest && { before: earliest }}
          onDayClick={(picked, modifiers) => !modifiers.disabled && pickDay(picked)}
          className="calendar"
        />
        {withTime && (
          <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold tracking-wide text-muted uppercase">Selected date</p>
              <p className="truncate font-semibold">{day ? format(day, 'EEEE, d MMMM') : 'No day yet'}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-lg font-semibold tabular-nums">
              <TimePart label="Hour" value={hour} max={23} onChange={setHour} />
              <span aria-hidden>:</span>
              <TimePart label="Minute" value={minute} max={59} onChange={setMinute} />
            </div>
          </div>
        )}
        <div className="mt-4 mb-1 flex gap-3">
          {withTime ? (
            <>
              <Button variant="ghost" onClick={onClose} className="h-13 flex-1">
                Cancel
              </Button>
              <Button disabled={!day} onClick={() => day && onPick(`${toDateInput(day.getTime())}T${clampPart(hour, 23)}:${clampPart(minute, 59)}`)} className="h-13 flex-1">
                Apply
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={onClose} className="h-13 flex-1">
                Cancel
              </Button>
              <Button variant="gain" disabled={!todayAllowed} onClick={() => pickDay(today)} className="h-13 flex-1">
                Today
              </Button>
            </>
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  )
}

/** Hour or minute box: digits only, tidied to two digits when left. */
function TimePart({ label, value, max, onChange }: { label: string; value: string; max: number; onChange: (value: string) => void }) {
  return (
    <input
      aria-label={label}
      inputMode="numeric"
      maxLength={2}
      value={value}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
      onFocus={(e) => e.target.select()}
      onBlur={() => onChange(clampPart(value, max))}
      className="h-12 w-14 rounded-tile bg-chip text-center outline-none focus:bg-surface focus:ring-2 focus:ring-ink"
    />
  )
}
