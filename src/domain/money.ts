import type { Minor } from './types'

/**
 * Parse user/AI text like "1,234.56", "1234,5" or "$ 20" into minor units.
 * The last `.` or `,` followed by 1-2 digits is treated as the decimal separator.
 */
export function parseAmount(input: string): Minor | null {
  const cleaned = input.replace(/[^\d.,-]/g, '')
  if (!/\d/.test(cleaned)) return null
  const negative = cleaned.startsWith('-')
  const unsigned = cleaned.replace(/-/g, '')
  const match = /^(.*?)[.,](\d{1,2})$/.exec(unsigned)
  const intPart = (match ? match[1]! : unsigned).replace(/[.,]/g, '')
  const fracPart = match ? match[2]!.padEnd(2, '0') : '00'
  const value = Number(intPart || '0') * 100 + Number(fracPart)
  if (!Number.isSafeInteger(value)) return null
  return negative ? -value : value
}

/** Minor units as text for an amount input, with integer math only: 123456 → "1234.56", 0 or undefined → "". */
export function amountInput(minor: Minor | undefined): string {
  if (!minor) return ''
  const abs = Math.abs(minor)
  return `${minor < 0 ? '-' : ''}${Math.trunc(abs / 100)}.${String(abs % 100).padStart(2, '0')}`
}

export function toMinor(major: number): Minor {
  return Math.round(major * 100)
}

export function toMajor(minor: Minor): number {
  return minor / 100
}

const formatters = new Map<string, Intl.NumberFormat>()

export function formatMoney(minor: Minor, currency = 'USD', opts: { sign?: boolean } = {}): string {
  const key = `${currency}:${opts.sign ? 1 : 0}`
  let fmt = formatters.get(key)
  if (!fmt) {
    fmt = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      signDisplay: opts.sign ? 'exceptZero' : 'auto',
    })
    formatters.set(key, fmt)
  }
  return fmt.format(toMajor(minor))
}

/** Split a formatted amount into whole and fraction parts for the big "$324.00" display. */
export function splitMoney(minor: Minor, currency = 'USD'): { whole: string; fraction: string } {
  const formatted = formatMoney(minor, currency)
  const idx = formatted.lastIndexOf('.')
  if (idx === -1) return { whole: formatted, fraction: '' }
  return { whole: formatted.slice(0, idx), fraction: formatted.slice(idx) }
}

/** Keypad state machine: digits are appended as cents ("cash register" input). */
export function keypadAppend(current: Minor, key: string): Minor {
  if (key === 'back') return Math.floor(current / 10)
  if (!/^\d$/.test(key)) return current
  const next = current * 10 + Number(key)
  return next > 99_999_999_999 ? current : next
}
