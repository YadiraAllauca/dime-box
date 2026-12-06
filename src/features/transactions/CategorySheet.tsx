import { Check, Plus, Search, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { saveCategory } from '@/db/repo'
import { canCreateCategory, searchCategories } from '@/domain/categorySearch'
import type { Category, CategoryKind } from '@/domain/types'
import { CategoryIcon } from '@/ui/CategoryIcon'
import { categoryFill } from '@/ui/categoryColors'
import { inputClass } from '@/ui/primitives'

interface Props {
  open: boolean
  onClose: () => void
  kind: CategoryKind
  /** Categories that can be picked here. */
  offered: readonly Category[]
  /** Every category, so a name that exists but isn't offered here is not created twice. */
  existing: readonly Category[]
  value: string | undefined
  onPick: (id: string) => void
}

/** Bottom sheet with every category of a kind: search by name, pick one, or create the typed name. */
export function CategorySheet(props: Props) {
  const { open, onClose } = props
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // Tap outside or Back closes it (light dismiss).
      {...{ closedby: 'any' }}
      aria-label="All categories"
      className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-[32px] bg-paper p-0 backdrop:bg-ink/40"
    >
      {/* Mounted only while open, so the search starts empty every time. */}
      {open && <SheetBody {...props} />}
    </dialog>
  )
}

function SheetBody({ onClose, kind, offered, existing, value, onPick }: Props) {
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string>()
  const matches = searchCategories(offered, kind, query)
  const name = query.trim()
  const creatable = canCreateCategory(existing, kind, query)

  async function create() {
    setError(undefined)
    try {
      onPick(await saveCategory({ name, kind, icon: 'circle-ellipsis', archived: false }))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="flex max-h-[80dvh] flex-col p-5 pb-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-xl font-semibold">{kind === 'income' ? 'Income categories' : 'Expense categories'}</h2>
        <button type="button" onClick={onClose} aria-label="Close" className="grid size-10 place-items-center rounded-full bg-surface">
          <X className="size-5" />
        </button>
      </div>
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input
          // eslint-disable-next-line jsx-a11y/no-autofocus -- opened by the user's own tap on "All"
          autoFocus
          type="search"
          enterKeyHint="search"
          className={`${inputClass} pl-12`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search or add a category"
          aria-label="Search or add a category"
        />
      </div>
      <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {matches.length > 0 && (
          <ul className="rounded-card bg-surface px-4">
            {matches.map((c) => (
              <li key={c.id} className="border-b border-line last:border-b-0">
                <button type="button" onClick={() => onPick(c.id)} aria-pressed={value === c.id} className="flex w-full items-center gap-3 py-3 text-left">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full text-ink" style={{ backgroundColor: categoryFill(c) }}>
                    <CategoryIcon name={c.icon} className="size-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{c.name}</span>
                  {value === c.id && <Check className="size-5 shrink-0" aria-hidden />}
                </button>
              </li>
            ))}
          </ul>
        )}
        {matches.length === 0 && !creatable && <p className="py-6 text-center text-sm text-muted">No categories here.</p>}
        {creatable && (
          <button type="button" onClick={() => void create()} className="mt-2 flex w-full items-center gap-3 rounded-card bg-surface px-4 py-3 text-left font-semibold">
            <span className="grid size-9 shrink-0 place-items-center rounded-full bg-chip">
              <Plus className="size-[18px]" />
            </span>
            <span className="min-w-0 flex-1 truncate">Create «{name}»</span>
          </button>
        )}
        {error && <p role="alert" className="mt-1.5 text-sm font-medium text-loss">{error}</p>}
      </div>
      <Link to="/categories" className="mt-4 text-center text-sm font-semibold text-muted underline">
        Manage categories
      </Link>
    </div>
  )
}
