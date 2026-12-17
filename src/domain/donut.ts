import type { Minor } from './types'

export interface DonutSlice {
  /** Category id, or `null` for the slice that groups the small ones. */
  id: string | null
  value: Minor
  /** Part of the arc this slice takes, 0..1. All slices add up to 1. */
  arc: number
}

/**
 * Slices for a donut from `[id, value]` entries sorted from largest to smallest. At most `max`
 * slices are drawn: when there are more entries, the last slice groups the rest. A slice never
 * gets less than `minArc` of the arc, so a tiny value can still be seen and tapped; the larger
 * ones give up that room in proportion.
 */
export function donutSlices(entries: ReadonlyArray<readonly [string, Minor]>, max = 5, minArc = 0.09): DonutSlice[] {
  const positive = entries.filter(([, v]) => v > 0)
  const head = positive.length > max ? positive.slice(0, max - 1) : positive
  const rest = positive.slice(head.length)
  const slices: Array<{ id: string | null; value: Minor }> = head.map(([id, value]) => ({ id, value }))
  if (rest.length > 0) slices.push({ id: null, value: rest.reduce((s, [, v]) => s + v, 0) })
  const total = slices.reduce((s, x) => s + x.value, 0)
  if (total === 0) return []

  const small = slices.filter((x) => x.value / total < minArc)
  const bigTotal = total - small.reduce((s, x) => s + x.value, 0)
  const room = 1 - small.length * minArc
  return slices.map((x) => ({ ...x, arc: x.value / total < minArc ? minArc : (x.value / bigTotal) * room }))
}
