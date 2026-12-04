import type { Category, CategoryKind } from './types'

/** 7 categories plus the "More" tile fill exactly two rows of four. */
export const QUICK_CATEGORY_LIMIT = 7

type Cat = Pick<Category, 'id' | 'kind' | 'archived'>

/**
 * The short list of categories offered first in the transaction form.
 * `categories` is in display order. The most used come first, then display order.
 * The selected one is always included.
 */
export function quickCategories<T extends Cat>(
  categories: readonly T[],
  kind: CategoryKind,
  opts: { usage?: ReadonlyMap<string, number>; selectedId?: string | undefined; limit?: number } = {},
): T[] {
  const { usage, selectedId, limit = QUICK_CATEGORY_LIMIT } = opts
  const all = categories.filter((c) => c.kind === kind && !c.archived)
  const ranked = all
    .map((c, order) => ({ c, order, used: usage?.get(c.id) ?? 0 }))
    .sort((x, y) => y.used - x.used || x.order - y.order)
    .map((x) => x.c)
  const quick = ranked.slice(0, limit)
  const selected = selectedId ? all.find((c) => c.id === selectedId) : undefined
  if (selected && !quick.includes(selected)) {
    if (quick.length >= limit) quick.pop()
    quick.push(selected)
  }
  return quick
}
