import { clsx } from 'clsx'
import type { ReactNode } from 'react'
import { Button } from './primitives'

/**
 * Shared pieces for every create/edit form, so they all read the same way:
 * the amount first and large, short labels, secondary details grouped in a grey box,
 * one sentence saying what will happen, then Cancel and the main action.
 */

export function FormCard({ title, children, className }: { title?: string; children: ReactNode; className?: string }) {
  return (
    <div className={clsx('space-y-5 rounded-card bg-surface p-5', className)}>
      {title && <h2 className="text-lg font-semibold">{title}</h2>}
      {children}
    </div>
  )
}

/** The amount, large, with the currency beside it. */
export function AmountField({
  label,
  value,
  onChange,
  currency,
  placeholder = '0.00',
  allowNegative,
}: {
  label: string
  value: string
  onChange: (v: string) => void
  currency: string
  placeholder?: string
  /** Account balances can be negative (card debt); amounts elsewhere can't. */
  allowNegative?: boolean
}) {
  return (
    <label className="block">
      <span className="block text-sm font-medium text-muted">{label}</span>
      <span className="mt-1 flex items-baseline gap-2 border-b-2 border-line pb-2 focus-within:border-ink">
        <input
          className="min-w-0 flex-1 bg-transparent text-[36px] leading-tight font-bold tabular-nums outline-none placeholder:text-muted/40"
          inputMode={allowNegative ? 'text' : 'decimal'}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
        />
        <span className="text-lg font-semibold text-muted">{currency}</span>
      </span>
    </label>
  )
}

/** Secondary details that belong together, like how a debt is paid back. */
export function FormGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="space-y-4 rounded-tile bg-chip/60 p-4">
      <h3 className="font-semibold">{title}</h3>
      {children}
    </section>
  )
}

/** One plain sentence with what these values add up to, before saving. */
export function FormSummary({ children, tone = 'gain' }: { children: ReactNode; tone?: 'gain' | 'accent' | 'loss' }) {
  return (
    <p
      className={clsx(
        'rounded-tile px-4 py-3 text-sm font-medium',
        tone === 'gain' && 'bg-gain-soft',
        tone === 'accent' && 'bg-accent-soft',
        tone === 'loss' && 'bg-loss/10 text-loss',
      )}
    >
      {children}
    </p>
  )
}

export function FormError({ message }: { message: string | undefined }) {
  return message ? <p role="alert" className="text-sm font-medium text-loss">{message}</p> : null
}

/** Cancel (or Remove, when editing) and the main action, which stays off until the form is complete. */
export function FormActions({
  onCancel,
  cancelLabel = 'Cancel',
  submitLabel,
  onSubmit,
  ready = true,
}: {
  onCancel: () => void
  cancelLabel?: string
  submitLabel: string
  onSubmit: () => void
  ready?: boolean
}) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Button variant="ghost" onClick={onCancel}>{cancelLabel}</Button>
      <Button variant="ink" onClick={onSubmit} disabled={!ready}>{submitLabel}</Button>
    </div>
  )
}
