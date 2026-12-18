import { addMonths, startOfMonth } from 'date-fns'

/** A month as it travels in a URL: `2026-12`. */
export function monthKey(date: Date | number): string {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

/** Start of the month written as `2026-12`, or `undefined` when the text is not a month. */
export function parseMonthKey(text: string | null | undefined): number | undefined {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text ?? '')
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, 1).getTime() : undefined
}

export interface MonthRange {
  /** Start of the earliest month that can be shown. */
  first: number
  /** Start of the latest one: the current month. */
  last: number
}

/** Months worth showing: from the oldest transaction to today. Just this month without transactions. */
export function monthRange(oldest: number | undefined, now: number): MonthRange {
  const last = startOfMonth(now).getTime()
  return { first: Math.min(oldest === undefined ? last : startOfMonth(oldest).getTime(), last), last }
}

/** The month brought inside the range. */
export function clampMonth(month: number, range: MonthRange): number {
  return Math.min(Math.max(startOfMonth(month).getTime(), range.first), range.last)
}

/** The month before (`-1`) or after (`1`), or the same one when that would leave the range. */
export function stepMonth(month: number, dir: 1 | -1, range: MonthRange): number {
  return clampMonth(addMonths(month, dir).getTime(), range)
}

export interface Swipe {
  /** Horizontal travel of the finger in px: negative towards the left. */
  dx: number
  dy: number
  /** How long the finger was down. */
  ms: number
}

const MIN_TRAVEL = 56
const MAX_MS = 700
/** A swipe has to be this many times wider than tall, so scrolling the page never changes the month. */
const SLOPE = 2

/**
 * What a finger gesture asks for: `1` for the next month (swipe to the left, as when turning a
 * page), `-1` for the previous one, `0` when it is a tap, a scroll or a slow drag.
 */
export function swipeStep({ dx, dy, ms }: Swipe): 1 | -1 | 0 {
  if (ms > MAX_MS || Math.abs(dx) < MIN_TRAVEL || Math.abs(dx) < Math.abs(dy) * SLOPE) return 0
  return dx < 0 ? 1 : -1
}
