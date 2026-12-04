import { clsx } from 'clsx'
import { format, parseISO } from 'date-fns'
import { CalendarDays, X } from 'lucide-react'
import { useRef } from 'react'
import { inputClass } from './primitives'

/** Day first, month by name: can't be misread as month/day. */
export const DATE_FORMAT = 'd MMM yyyy'
export const DATE_TIME_FORMAT = 'd MMM yyyy, HH:mm'

/**
 * Date (or date and time) field that always reads day, month, year.
 * A native date input shows the browser's own order (month first on US-English phones),
 * so the native input stays hidden and only provides the calendar.
 * `value` uses the native formats: `yyyy-MM-dd`, or `yyyy-MM-ddTHH:mm` with `withTime`.
 */
export function DateField({
  value,
  onChange,
  withTime = false,
  min,
  disabled = false,
  clearable = false,
  placeholder = 'Pick a date',
}: {
  value: string
  onChange: (value: string) => void
  withTime?: boolean
  min?: string
  disabled?: boolean
  /** Show a control to empty the field (optional dates). */
  clearable?: boolean
  placeholder?: string
}) {
  const native = useRef<HTMLInputElement>(null)

  function open() {
    const el = native.current
    if (!el) return
    try {
      el.showPicker()
    } catch {
      // Older browsers: focusing the native field opens its picker on phones.
      el.focus()
      el.click()
    }
  }

  return (
    <span className="relative block">
      <button type="button" onClick={open} disabled={disabled} className={clsx(inputClass, 'flex items-center justify-between gap-2 text-left disabled:opacity-60')}>
        <span className={clsx('truncate', !value && 'text-muted')}>{value ? format(parseISO(value), withTime ? DATE_TIME_FORMAT : DATE_FORMAT) : placeholder}</span>
        {!(clearable && value) && <CalendarDays className="size-5 shrink-0 text-muted" aria-hidden />}
      </button>
      {clearable && value && !disabled && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear date" className="absolute top-1/2 right-2 grid size-10 -translate-y-1/2 place-items-center rounded-full text-muted">
          <X className="size-5" />
        </button>
      )}
      <input
        ref={native}
        type={withTime ? 'datetime-local' : 'date'}
        value={value}
        min={min}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        aria-hidden
        className="pointer-events-none absolute bottom-0 left-0 size-px opacity-0"
      />
    </span>
  )
}
