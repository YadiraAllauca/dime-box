import type { ReactNode } from 'react'
import { CategoryIcon } from '@/ui/CategoryIcon'

export interface Arc {
  key: string
  /** Part of the ring, 0..1. */
  arc: number
  /** A colour token, e.g. `var(--color-accent-ink)`. */
  color: string
  /** Strength of the colour, 0..1. Arcs of one ring share the colour and differ in this. */
  opacity?: number
  /** Category icon drawn on the arc; an unknown name draws an ellipsis. */
  icon?: string | undefined
  /** The arc in focus: drawn at full strength and thicker, while the others are dimmed. */
  selected?: boolean
  onSelect?: (() => void) | undefined
}

const SIZE = 250
const STROKE = 30
/** How much thicker the arc in focus is. */
const GROW = 6
const C = SIZE / 2
const R = C - (STROKE + GROW) / 2
/** Round caps reach past the ends of a path by this angle, so each arc is drawn shorter by it. */
const CAP = STROKE / 2 / R
const GAP = 0.04
const ICON = 15
/** Strength of the arcs out of focus. */
const DIMMED = 0.14
/** From this strength up the arc is dark enough for a white icon. */
const STRONG = 0.6

/** Point on the ring at angle `a`, measured clockwise from the top. */
const xy = (a: number): [number, number] => [C + R * Math.sin(a), C - R * Math.cos(a)]
const point = (a: number) => xy(a).map((n) => n.toFixed(1)).join(',')

/**
 * Ring split into rounded arcs, clockwise from the top, each with the icon of its category and
 * room in the middle for the total (`children`). When one arc is `selected` it is in focus and
 * the others are dimmed. The arcs are decorative: the text around the ring carries the same data
 * and the same actions for assistive technology. Tapping an arc is a shortcut.
 */
export function Donut({ arcs, children }: { arcs: Arc[]; children?: ReactNode }) {
  const focused = arcs.some((a) => a.selected)
  return (
    <div className="relative mx-auto w-full max-w-[250px]">
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="w-full" aria-hidden>
        {arcs.length === 0 && <circle cx={C} cy={C} r={R} fill="none" stroke="var(--color-chip)" strokeWidth={STROKE} />}
        {layout(arcs).map(({ d, mid }, i) => {
          const s = arcs[i]!
          const opacity = focused ? (s.selected ? 1 : DIMMED) : (s.opacity ?? 1)
          const [x, y] = xy(mid)
          const scale = ICON / 24
          return (
            <g key={s.key}>
              <path
                data-arc={s.key}
                d={d}
                fill="none"
                stroke={s.color}
                strokeOpacity={opacity}
                strokeWidth={s.selected ? STROKE + GROW : STROKE}
                strokeLinecap="round"
                onClick={s.onSelect}
                className={s.onSelect ? 'cursor-pointer' : undefined}
              />
              <g
                data-arc-icon={s.key}
                pointerEvents="none"
                transform={`translate(${(x - ICON / 2).toFixed(1)},${(y - ICON / 2).toFixed(1)}) scale(${scale})`}
                style={{ color: opacity >= STRONG ? 'var(--color-surface)' : s.color }}
              >
                <CategoryIcon name={s.icon} />
              </g>
            </g>
          )
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-12 text-center">{children}</div>
    </div>
  )
}

/** Path of each arc and the angle of its middle, where its icon goes. */
function layout(arcs: readonly Arc[]): Array<{ d: string; mid: number }> {
  const out: Array<{ d: string; mid: number }> = []
  let from = 0
  for (const s of arcs) {
    const span = s.arc * Math.PI * 2
    const a0 = from + CAP + GAP / 2
    const a1 = Math.max(a0 + 0.001, from + span - CAP - GAP / 2)
    out.push({ d: `M${point(a0)} A${R},${R} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${point(a1)}`, mid: from + span / 2 })
    from += span
  }
  return out
}
