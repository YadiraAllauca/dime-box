import { clsx } from 'clsx'
import { ChevronDown, ChevronUp, Plus, X } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useCategories, useTransactions } from '@/db/hooks'
import { saveCategory } from '@/db/repo'
import { quickCategories } from '@/domain/quickCategories'
import type { Category, CategoryKind } from '@/domain/types'
import { CategoryIcon } from '@/ui/CategoryIcon'
import { categoryFill } from '@/ui/categoryColors'
import { inputClass } from '@/ui/primitives'

const tile = 'flex flex-col items-center gap-1.5 rounded-tile p-2 text-center text-[11px] leading-tight font-medium'

/**
 * Category grid used wherever a category is chosen: two rows of the most used categories, expandable.
 * The x in a tile's corner removes (archives) the category; "New" adds one.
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
  const [expanded, setExpanded] = useState(false)
  const [adding, setAdding] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState<string>()
  const [removed, setRemoved] = useState<Category>()

  const offered = excludeIds ? categories.filter((c) => !excludeIds.has(c.id)) : categories
  const all = offered.filter((c) => !c.archived && c.kind === kind)
  const tileBg = onCard ? 'bg-chip' : 'bg-surface'
  const usage = useMemo(() => {
    const map = new Map<string, number>()
    for (const t of txs) if (t.categoryId) map.set(t.categoryId, (map.get(t.categoryId) ?? 0) + 1)
    return map
  }, [txs])
  const quick = quickCategories(offered, kind, { usage, selectedId: value })

  function pick(c: Category) {
    onChange(c.id)
    setExpanded(false)
  }

  /** Archive: gone from every picker, but past transactions keep its name. */
  async function remove(c: Category) {
    await saveCategory({ ...c, archived: true })
    if (value === c.id) onChange(undefined)
    setRemoved(c)
  }

  async function undoRemove() {
    if (removed) await saveCategory({ ...removed, archived: false })
    setRemoved(undefined)
  }

  async function add() {
    setError(undefined)
    try {
      const id = await saveCategory({ name, kind, icon: 'circle-ellipsis', archived: false })
      onChange(id)
      setName('')
      setAdding(false)
      setExpanded(false)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <fieldset>
      <div className="mb-2 flex min-h-8 items-center justify-between">
        <legend className="float-left text-sm font-medium text-muted">Category</legend>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className="flex items-center gap-1 rounded-full bg-chip px-3 py-1.5 text-sm font-semibold">
            <Plus className="size-4" /> New
          </button>
        )}
      </div>
      {adding && (
        <div className="mb-3">
          <div className="flex gap-2">
            <input
              // eslint-disable-next-line jsx-a11y/no-autofocus -- opened by the user's own tap on "New"
              autoFocus
              className={inputClass}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && void add()}
              placeholder={`New ${kind} category`}
              aria-label="New category name"
            />
            <button type="button" onClick={() => void add()} className="shrink-0 rounded-full bg-ink px-5 text-sm font-semibold text-white">
              Add
            </button>
            <button type="button" onClick={() => { setAdding(false); setError(undefined) }} aria-label="Cancel" className="grid size-14 shrink-0 place-items-center rounded-full bg-chip">
              <X className="size-5" />
            </button>
          </div>
          {error && <p role="alert" className="mt-1.5 text-sm font-medium text-loss">{error}</p>}
        </div>
      )}
      <div className="grid grid-cols-4 gap-2">
        {(expanded ? all : quick).map((c) => (
          <div key={c.id} className="relative">
            <button
              type="button"
              onClick={() => pick(c)}
              aria-pressed={value === c.id}
              className={clsx(tile, 'size-full', value === c.id ? 'bg-ink text-white' : tileBg)}
            >
              <span className="grid size-9 place-items-center rounded-full text-ink" style={{ backgroundColor: categoryFill(c) }}>
                <CategoryIcon name={c.icon} className="size-[18px]" />
              </span>
              <span className="line-clamp-2">{c.name}</span>
            </button>
            {all.length > 1 && (
              // Corner badge; the padding widens the touch area.
              <button type="button" onClick={() => void remove(c)} aria-label={`Remove ${c.name}`} className="absolute -top-1.5 -right-1.5 p-1.5">
                <span className={clsx('grid size-5 place-items-center rounded-full text-muted ring-2', onCard ? 'bg-surface ring-chip' : 'bg-chip ring-paper')}>
                  <X className="size-3" strokeWidth={3} />
                </span>
              </button>
            )}
          </div>
        ))}
        {all.length > quick.length && (
          <ToggleTile onClick={() => setExpanded(!expanded)} expanded={expanded}>
            {expanded ? 'Less' : 'More'}
          </ToggleTile>
        )}
      </div>
      {removed && (
        <output className="mt-2 flex items-center justify-between rounded-tile bg-chip px-4 py-2 text-sm">
          <span className="truncate">Removed {removed.name}</span>
          <button type="button" onClick={() => void undoRemove()} className="font-semibold underline">
            Undo
          </button>
        </output>
      )}
    </fieldset>
  )
}

function ToggleTile({ onClick, expanded, children }: { onClick: () => void; expanded: boolean; children: ReactNode }) {
  const Icon = expanded ? ChevronUp : ChevronDown
  return (
    <button type="button" onClick={onClick} aria-expanded={expanded} className={clsx(tile, 'bg-chip')}>
      <span className="grid size-9 place-items-center rounded-full bg-surface">
        <Icon className="size-[18px]" />
      </span>
      {children}
    </button>
  )
}
