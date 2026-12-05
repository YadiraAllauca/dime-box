import { format } from 'date-fns'

/** Value for a date field (`yyyy-MM-dd`) from a timestamp. */
export const toDateInput = (ts: number) => format(ts, 'yyyy-MM-dd')

/** A date field's `yyyy-MM-dd` → that local day at its start, at noon (stable across DST) or at its last millisecond. */
export function fromDateInput(value: string, at: 'start' | 'noon' | 'end'): number {
  const [y, m, d] = value.split('-').map(Number)
  if (at === 'start') return new Date(y!, m! - 1, d!).getTime()
  return at === 'noon' ? new Date(y!, m! - 1, d!, 12).getTime() : new Date(y!, m! - 1, d!, 23, 59, 59, 999).getTime()
}
