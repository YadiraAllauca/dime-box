import { format } from 'date-fns'
import type { DebtProjection } from '@/domain/debts'
import { formatMoney } from '@/domain/money'

/** One line about when a debt ends, from its projection. */
export function projectionText(p: DebtProjection, currency: string): string {
  switch (p.kind) {
    case 'paid':
      return 'Paid off'
    case 'no-payment':
      return 'No monthly payment set'
    case 'never':
      return `The payment doesn't cover the ${formatMoney(p.monthlyInterest, currency)} of monthly interest`
    case 'ends':
      return `${p.payments === 1 ? '1 payment' : `${p.payments} payments`} left · paid off in ${format(p.payoffDate, 'MMM yyyy')}`
  }
}

/** Basis points as a percent: 1200 → "12", 1250 → "12.5". */
export const rateText = (bps: number) => String(bps / 100)
