/**
 * Pastel fills for category tiles. Icons on top stay in ink, so contrast never
 * depends on the fill. Keys are stored on the category (`color`).
 */
export const CATEGORY_COLORS = {
  green: '#bfe49c',
  gold: '#f2e3a6',
  blue: '#bfd2f7',
  pink: '#f7c9e5',
  lilac: '#e6cbf4',
  peach: '#f9cfb5',
  mint: '#bfe9d7',
  sand: '#e9e1d2',
} as const

export type CategoryColor = keyof typeof CATEGORY_COLORS

const KEYS = Object.keys(CATEGORY_COLORS) as CategoryColor[]

/** Stored color, or a stable one derived from the id for older records. */
export function categoryFill(category: { id: string; color?: string } | undefined): string {
  if (!category) return CATEGORY_COLORS.sand
  if (category.color && category.color in CATEGORY_COLORS) return CATEGORY_COLORS[category.color as CategoryColor]
  let h = 0
  for (const ch of category.id) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return CATEGORY_COLORS[KEYS[h % KEYS.length]!]
}

export const CATEGORY_COLOR_KEYS = KEYS
