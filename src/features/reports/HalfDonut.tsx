export interface Arc {
  key: string
  /** Part of the half circle, 0..1. */
  arc: number
  /** A colour token, e.g. `var(--color-accent-ink)`. */
  color: string
  /** Strength of the colour, 0..1. Arcs of one ring share the colour and differ in this. */
  opacity?: number
  onSelect?: (() => void) | undefined
}

const W = 300
const STROKE = 30
const R = W / 2 - STROKE / 2 - 2
const CY = R + STROKE / 2 + 2
/** Round caps reach past the ends of a path by this angle, so each arc is drawn shorter by it. */
const CAP = STROKE / 2 / R
const GAP = 0.035

const point = (a: number) => `${(W / 2 - R * Math.cos(a)).toFixed(1)},${(CY - R * Math.sin(a)).toFixed(1)}`

/**
 * Half ring split into rounded arcs, left to right. Decorative: the list under it carries the
 * same data and the same actions for assistive technology. Tapping an arc is a shortcut.
 */
export function HalfDonut({ arcs }: { arcs: Arc[] }) {
  return (
    <svg viewBox={`0 0 ${W} ${CY + STROKE / 2 + 2}`} className="w-full" aria-hidden>
      {paths(arcs).map((d, i) => {
        const s = arcs[i]!
        return <path key={s.key} d={d} fill="none" stroke={s.color} strokeOpacity={s.opacity ?? 1} strokeWidth={STROKE} strokeLinecap="round" onClick={s.onSelect} className={s.onSelect ? 'cursor-pointer' : undefined} />
      })}
    </svg>
  )
}

function paths(arcs: readonly Arc[]): string[] {
  const out: string[] = []
  let from = 0
  for (const s of arcs) {
    const span = s.arc * Math.PI
    const a0 = from + CAP + GAP / 2
    const a1 = Math.max(a0 + 0.001, from + span - CAP - GAP / 2)
    out.push(`M${point(a0)} A${R},${R} 0 0 1 ${point(a1)}`)
    from += span
  }
  return out
}
