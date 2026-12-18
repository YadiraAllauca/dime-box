import { CircleAlert, CircleCheck, TriangleAlert } from 'lucide-react'

/** Budget status is always shown as icon + text, never color alone. */
export const STATUS_LABEL = {
  ok: { label: 'On track', icon: CircleCheck, className: 'text-gain' },
  warning: { label: 'Almost there', icon: TriangleAlert, className: 'text-accent-ink' },
  over: { label: 'Over budget', icon: CircleAlert, className: 'text-loss' },
} as const

/** How much of the limit is used, as a whole percent. */
export function budgetPercent(spent: number, limit: number): number {
  return limit > 0 ? Math.round((spent / limit) * 100) : 0
}
