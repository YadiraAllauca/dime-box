import { clsx } from 'clsx'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

const R = 30
const C = 38
/** The gauge is three quarters of a circle, open at the bottom. */
const START = -Math.PI * 0.75
const SWEEP = Math.PI * 1.5

const point = (a: number) => `${(C + R * Math.sin(a)).toFixed(1)},${(C - R * Math.cos(a)).toFixed(1)}`
const arc = (share: number) => `M${point(START)} A${R},${R} 0 ${SWEEP * share > Math.PI ? 1 : 0} 1 ${point(START + SWEEP * share)}`

/**
 * One amount as a small gauge: an arc filled by `share` (0..1) around an icon, with a label and
 * the amount under it. With `to` it is a link. `amount` is absent while amounts are hidden.
 */
export function Gauge({
  to,
  label,
  amount,
  share,
  color,
  Icon,
  describe,
  loss,
}: {
  to?: string
  label: string
  amount: string | undefined
  share: number
  /** A colour token, e.g. `var(--color-gain)`. */
  color: string
  Icon: LucideIcon
  /** Spoken name, when it needs more than the label (for example the month). */
  describe?: string
  loss?: boolean | undefined
}) {
  const body = (
    <>
      <span className="relative size-[76px]" aria-hidden>
        <svg viewBox="0 0 76 76" className="size-full">
          <path d={arc(1)} fill="none" stroke="var(--color-chip)" strokeWidth="8" strokeLinecap="round" />
          {share > 0 && <path d={arc(Math.max(0.03, Math.min(1, share)))} fill="none" stroke={color} strokeWidth="8" strokeLinecap="round" />}
        </svg>
        <Icon className="absolute inset-0 m-auto size-[18px]" />
      </span>
      <span className="text-xs text-muted">{label}</span>
      <span className={clsx('max-w-full truncate text-[15px] font-bold tabular-nums', loss && 'text-loss')}>{amount ?? '••••'}</span>
    </>
  )
  const name = describe ?? label
  const className = 'flex min-w-0 flex-col items-center rounded-tile py-1 text-center'
  if (!to) return <div className={className}>{body}</div>
  return (
    <Link to={to} aria-label={amount === undefined ? `${name}, hidden` : `${name}: ${amount}`} className={clsx(className, 'active:bg-chip')}>
      {body}
    </Link>
  )
}
