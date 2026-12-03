import { clsx } from 'clsx'
import { ChevronLeft } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'
import { splitMoney } from '@/domain/money'
import { CategoryIcon } from './CategoryIcon'
import { useGoBack } from './useGoBack'

type Variant = 'accent' | 'gain' | 'ink' | 'ghost' | 'danger'

export function Button({
  variant = 'ink',
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return (
    <button
      type="button"
      className={clsx(
        'inline-flex h-14 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold transition-transform active:scale-[0.98] disabled:opacity-40',
        variant === 'accent' && 'bg-accent text-ink',
        variant === 'gain' && 'bg-gain-soft text-ink',
        variant === 'ink' && 'bg-ink text-white',
        variant === 'ghost' && 'border border-line bg-surface text-ink',
        variant === 'danger' && 'border border-loss/30 bg-surface text-loss',
        className,
      )}
      {...props}
    />
  )
}

/** Square outlined icon button used in screen headers (back, more…). */
export function IconButton({ label, className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      className={clsx('grid size-12 place-items-center rounded-full bg-surface active:bg-chip', className)}
      {...props}
    >
      {children}
    </button>
  )
}

export function Screen({
  title,
  back,
  action,
  children,
}: {
  title?: string
  back?: boolean
  action?: ReactNode
  children: ReactNode
}) {
  const goBack = useGoBack()
  return (
    <div className="px-5 pt-6 pb-8">
      {(back || action || title) && (
        <header className="mb-6 flex items-center gap-3">
          {back && (
            <IconButton label="Go back" onClick={() => goBack()}>
              <ChevronLeft className="size-5" />
            </IconButton>
          )}
          {title && <h1 className={clsx('flex-1 font-semibold', back ? 'text-lg' : 'text-[28px] tracking-tight')}>{title}</h1>}
          {action}
        </header>
      )}
      {children}
    </div>
  )
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={clsx('rounded-card bg-surface p-5', className)}>{children}</section>
}

/** Rounded tile with a glyph. Categories pass their pastel `fill`. */
export function IconTile({
  icon,
  tone = 'chip',
  fill,
  size = 'md',
}: {
  icon?: string | undefined
  tone?: 'ink' | 'accent' | 'gain' | 'chip'
  fill?: string
  size?: 'md' | 'lg'
}) {
  return (
    <span
      style={fill ? { backgroundColor: fill } : undefined}
      className={clsx(
        'grid shrink-0 place-items-center rounded-tile',
        size === 'md' ? 'size-12' : 'size-14',
        !fill && tone === 'ink' && 'bg-ink text-white',
        !fill && tone === 'accent' && 'bg-accent text-ink',
        !fill && tone === 'gain' && 'bg-gain-soft text-ink',
        !fill && tone === 'chip' && 'bg-chip text-ink',
        fill && 'text-ink',
      )}
    >
      <CategoryIcon name={icon} className="size-6" />
    </span>
  )
}

/** Big amount where the fraction is set lighter: "$324" + ".00". */
export function BigAmount({ minor, currency, className, muted = 'text-muted' }: { minor: number; currency: string; className?: string; muted?: string }) {
  const { whole, fraction } = splitMoney(minor, currency)
  return (
    <span className={clsx('font-bold tracking-tight tabular-nums', className)}>
      {whole}
      <span className={muted}>{fraction}</span>
    </span>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-card border border-dashed border-line px-6 py-10 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-muted">{children}</div>}
    </div>
  )
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-muted">{label}</span>
      {children}
      {hint && <span className="mt-1.5 block text-xs text-muted">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'h-13 w-full rounded-tile border border-line bg-surface px-4 text-[15px] outline-none focus:border-ink placeholder:text-muted/70'

export function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T
  /** `tone: 'gain'` paints the selected option green (used for income). */
  options: ReadonlyArray<{ value: T; label: string; tone?: 'accent' | 'gain' }>
  onChange: (v: T) => void
  label: string
}) {
  return (
    <div role="tablist" aria-label={label} className="flex gap-2 overflow-x-auto">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          type="button"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={clsx(
            'flex-1 rounded-2xl px-4 py-3 text-[15px] font-semibold whitespace-nowrap transition-colors',
            value === o.value ? (o.tone === 'gain' ? 'bg-gain-soft text-ink' : 'bg-accent text-ink') : 'bg-chip text-muted',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
