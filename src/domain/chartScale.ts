/**
 * Top of a bar chart's scale. Normally the largest value, but when one value is far above
 * the rest (more than 3× the next largest) the scale stops at 1.2× that next one, so a
 * single huge month doesn't flatten the others. Bars above the top are drawn as cut.
 */
export function chartTop(values: readonly number[]): { top: number; capped: boolean } {
  const sorted = values.filter((v) => v > 0).sort((a, b) => b - a)
  const [first = 0, second = 0] = sorted
  if (first === 0) return { top: 1, capped: false }
  if (second > 0 && first > second * 3) return { top: Math.round(second * 1.2), capped: true }
  return { top: first, capped: false }
}
