import { addDays, addMonths, addWeeks, addYears } from 'date-fns'
import type { Recurring, RecurringFrequency } from './types'

type Schedule = Pick<Recurring, 'startDate' | 'frequency' | 'endDate' | 'generated'>

const STEP = { daily: addDays, weekly: addWeeks, monthly: addMonths, yearly: addYears } satisfies Record<RecurringFrequency, unknown>

/** Date of occurrence `k` (0 = the start). Anchored on the start, so day 31 doesn't drift. */
export function occurrenceDate(startDate: number, frequency: RecurringFrequency, k: number): number {
  return STEP[frequency](startDate, k).getTime()
}

/** Next occurrence not created yet, or `undefined` when the schedule has ended. */
export function nextOccurrence(rule: Schedule): number | undefined {
  const next = occurrenceDate(rule.startDate, rule.frequency, rule.generated)
  return rule.endDate !== undefined && next > rule.endDate ? undefined : next
}

/**
 * Occurrences that have arrived and haven't been created yet, oldest first,
 * and the new `generated` count once they are. The end date is inclusive.
 */
export function dueOccurrences(rule: Schedule, now: number, limit = 1_000): { dates: number[]; generated: number } {
  const dates: number[] = []
  let generated = rule.generated
  while (dates.length < limit) {
    const date = occurrenceDate(rule.startDate, rule.frequency, generated)
    if (date > now || (rule.endDate !== undefined && date > rule.endDate)) break
    dates.push(date)
    generated++
  }
  return { dates, generated }
}
