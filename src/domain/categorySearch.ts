import type { Category, CategoryKind } from './types'

type Cat = Pick<Category, 'name' | 'kind' | 'archived'>

/** Lower case, without accents and outer spaces, so "Café" matches "cafe". */
export function fold(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim()
}

/** Non-archived categories of a kind whose name contains the query, sorted by name. An empty query returns them all. */
export function searchCategories<T extends Cat>(categories: readonly T[], kind: CategoryKind, query: string): T[] {
  const q = fold(query)
  return categories
    .filter((c) => c.kind === kind && !c.archived && fold(c.name).includes(q))
    .sort((a, b) => a.name.localeCompare(b.name))
}

/** True when the typed name is not blank and no non-archived category of that kind already has it. */
export function canCreateCategory(categories: readonly Cat[], kind: CategoryKind, query: string): boolean {
  const q = fold(query)
  return q !== '' && !categories.some((c) => c.kind === kind && !c.archived && fold(c.name) === q)
}
