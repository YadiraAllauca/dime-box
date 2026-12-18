import type { ReactNode } from 'react'

export interface Arc {
  key: string
  /** Part of the ring, 0..1. */
  arc: number
  /** A colour token, e.g. `var(--color-accent-ink)`. */
  color: string
  /** Strength of the colour, 0..1. Arcs of one ring share the colour and differ in this. */
  opacity?: number
  onSelect?: (() => void) | undefined
}

const SIZE = 250
const STROKE = 26
const C = SIZE / 2
const R = C - STROKE / 2 - 2
/** Round caps reach past the ends of a path by this angle, so each arc is drawn shorter by it. */
const CAP = STROKE / 2 / R
const GAP = 0.04

/** Point on the ring at angle `a`, measured clockwise from the top. */
const point = (a: number) => `${(C + R * Math.sin(a)).toFixed(1)},${(C - R * Math.cos(a)).toFixed(1)}`

/**
 * Ring split into rounded arcs, clockwise from the top, with room in the middle for the total
 * (`children`). The arcs are decorative: the list under the ring carries the same data and the
 * same actions for assistive technology. Tapping an arc is a shortcut.
 */
export function Donut({ arcs, children }: { arcs: Arc[]; children?: ReactNode }) {
  return (
    <div className="relative mx-auto w-full max-w-[250px]">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full" aria-hidden>
        {arcs.length === 0 && <circle cx={C} cy={C} r={R} fill="none" stroke="var(--color-chip)" strokeWidth={STROKE} />}
        {paths(arcs).map((d, i) => {
          const s = arcs[i]!
          return <path key={s.key} d={d} fill="none" stroke={s.color} strokeOpacity={s.opacity ?? 1} strokeWidth={STROKE} strokeLinecap="round" onClick={s.onSelect} className={s.onSelect ? 'cursor-pointer' : undefined} />
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-10 text-center">{children}</div>
    </div>
  )
}

function paths(arcs: readonly Arc[]): string[] {
  const out: string[] = []
  let from = 0
  for (const s of arcs) {
    const span = s.arc * Math.PI * 2
    const a0 = from + CAP + GAP / 2
    const a1 = Math.max(a0 + 0.001, from + span - CAP - GAP / 2)
    out.push(`M${point(a0)} A${R},${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${point(a1)}`)
    from += span
  }
  return out
}
