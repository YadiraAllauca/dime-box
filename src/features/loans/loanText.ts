import { format } from 'date-fns'
import type { LoanStatus } from '@/domain/loans'
import { DATE_FORMAT } from '@/ui/DateField'

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`

/** One line on when the money is due: "Due 5 Mar 2026, in 23 days", "10 days overdue", … */
export function dueText(s: LoanStatus): string {
  if (s.state === 'repaid') return `Repaid after ${days(s.daysOut)}`
  if (s.daysLeft === undefined) return `No return date, out for ${days(s.daysOut)}`
  const date = format(s.loan.dueDate!, DATE_FORMAT)
  if (s.daysLeft < 0) return `${days(-s.daysLeft)} overdue (due ${date})`
  return s.daysLeft === 0 ? `Due today, ${date}` : `Due ${date}, in ${days(s.daysLeft)}`
}

/** Gain as a percent of the amount lent, one decimal. Display only. */
export function gainPercent(s: LoanStatus): string {
  const tenths = s.loan.principal > 0 ? Math.round((s.gain * 1000) / s.loan.principal) : 0
  return `${tenths / 10}%`
}

export function termsText(s: LoanStatus): string {
  const { rateBps, ratePer } = s.loan
  return rateBps !== undefined ? `${rateBps / 100}% per ${ratePer ?? 'month'}` : 'Fixed total'
}

/** The same in a few words, for a chip: "Due 5 Mar · 23 days", "10 days overdue", "No return date", "Repaid". */
export function dueChip(s: LoanStatus): string {
  if (s.state === 'repaid') return 'Repaid'
  if (s.daysLeft === undefined) return 'No return date'
  if (s.daysLeft < 0) return `${days(-s.daysLeft)} overdue`
  return s.daysLeft === 0 ? 'Due today' : `Due ${format(s.loan.dueDate!, 'd MMM')} · ${days(s.daysLeft)}`
}
