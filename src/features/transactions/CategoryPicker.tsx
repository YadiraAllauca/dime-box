import { clsx } from 'clsx'
import { LayoutGrid } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCategories, useTransactions } from '@/db/hooks'
import { quickCategories } from '@/domain/quickCategories'
import type { CategoryKind } from '@/domain/types'
import { CategoryIcon } from '@/ui/CategoryIcon'
import { categoryFill } from '@/ui/categoryColors'
import { CategorySheet } from './CategorySheet'

const tile = 'flex flex-col items-center gap-1.5 rounded-tile p-2 text-center text-[11px] leading-tight font-medium'

/**
 * Category grid used wherever a category is chosen: the most used categories, and an "All" tile
 * that opens a sheet with the full list, a search box and a way to create one.
 * Categories are archived from the Categories screen, never from here.
 */
export function CategoryPicker({
  kind,
  value,
  onChange,
  excludeIds,
  onCard = false,
}: {
  kind: CategoryKind
  value: string | undefined
  onChange: (id: string | undefined) => void
  /** Categories that can't be chosen here (e.g. ones that already have a budget). */
  excludeIds?: ReadonlySet<string>
  /** Set when the picker sits on a white card, so the tiles stay visible. */
  onCard?: boolean
}) {
  const categories = useCategories()
  const txs = useTransactions()
  const [sheetOpen, setSheetOpen] = useState(false)

  const offered = excludeIds ? categories.filter((c) => !excludeIds.has(c.id)) : categories
  const tileBg = onCard ? 'bg-chip' : 'bg-surface'
  const usage = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of txs) if (t.categoryId) map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + 1)
    return map
  }, [txs])
  const quick = quickCategories(offered, kind, { usage, selectedId: value })

  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium text-muted">Category</legend>
      <div className="grid grid-cols-4 gap-2">
        {quick.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => onChange(c.id)}
            aria-pressed={value === c.id}
            className={clsx(tile, value === c.id ? 'bg-ink text-white' : tileBg)}
          >
            <span className="grid size-9 place-items-center rounded-full text-ink" style={{ backgroundColor: categoryFill(c) }}>
              <CategoryIcon name={c.icon} className="size-[18px]" />
            </span>
            <span className="line-clamp-2">{c.name}</span>
          </button>
        ))}
        <button type="button" onClick={() => setSheetOpen(true)} aria-haspopup="dialog" className={clsx(tile, 'bg-chip')}>
          <span className="grid size-9 place-items-center rounded-full bg-surface">
            <LayoutGrid className="size-[18px]" />
          </span>
          All
        </button>
      </div>
      <CategorySheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        kind={kind}
        offered={offered}
        existing={categories}
        value={value}
        onPick={(id) => {
          onChange(id)
          setSheetOpen(false)
        }}
      />
    </fieldset>
  )
}
