import { clsx } from 'clsx'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router'
import { useCategories } from '@/db/hooks'
import { saveCategory } from '@/db/repo'
import type { Category, CategoryKind } from '@/domain/types'
import { CategoryIcon } from '@/ui/CategoryIcon'
import { CATEGORY_COLOR_KEYS, CATEGORY_COLORS, categoryFill, type CategoryColor } from '@/ui/categoryColors'
import { CATEGORY_ICONS } from '@/ui/categoryIcons'
import { Button, Field, IconTile, inputClass, Screen, Segmented } from '@/ui/primitives'

const KINDS = [
  { value: 'expense', label: 'Expense' },
  { value: 'income', label: 'Income', tone: 'gain' },
] as const

export function CategoriesPage() {
  const categories = useCategories()
  const [kind, setKind] = useState<CategoryKind>('expense')
  const [editing, setEditing] = useState<Partial<Category> | null>(null)
  const list = categories.filter((c) => c.kind === kind).sort((a, b) => Number(a.archived) - Number(b.archived) || a.name.localeCompare(b.name))

  return (
    <Screen
      back
      title="Categories"
      action={
        <Link to="/sort" className="flex items-center gap-1.5 rounded-full bg-surface px-4 py-2.5 text-sm font-semibold">
          <Sparkles className="size-4" aria-hidden /> Sort Others
        </Link>
      }
    >
      <Segmented label="Category type" value={kind} options={KINDS} onChange={setKind} />

      {editing ? (
        <CategoryEditor key={editing.id ?? 'new'} initial={editing} kind={kind} onDone={() => setEditing(null)} />
      ) : (
        <Button variant="gain" className="mt-5 w-full" onClick={() => setEditing({})}>
          New {kind} category
        </Button>
      )}

      <div className="mt-5 rounded-card bg-surface px-4">
        {list.map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setEditing(c)}
            className={clsx('flex w-full items-center gap-4 border-b border-line py-3 text-left last:border-b-0', c.archived && 'opacity-45')}
          >
            <IconTile icon={c.icon} fill={categoryFill(c)} />
            <span className="flex-1 text-[17px] font-medium">{c.name}</span>
            {c.archived && <span className="text-sm text-muted">Archived</span>}
          </button>
        ))}
      </div>
    </Screen>
  )
}

function CategoryEditor({ initial, kind, onDone }: { initial: Partial<Category>; kind: CategoryKind; onDone: () => void }) {
  const [name, setName] = useState(initial.name ?? '')
  const [icon, setIcon] = useState(initial.icon ?? 'circle-ellipsis')
  const [color, setColor] = useState<CategoryColor>(
    initial.color && initial.color in CATEGORY_COLORS ? (initial.color as CategoryColor) : 'lilac',
  )
  const [archived, setArchived] = useState(initial.archived ?? false)
  const [error, setError] = useState<string>()

  async function submit() {
    try {
      await saveCategory({ ...(initial.id ? { id: initial.id } : {}), name, icon, color, kind: initial.kind ?? kind, archived })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <div className="mt-5 space-y-4 rounded-card bg-surface p-5">
      <Field label="Name">
        <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-muted">Icon</legend>
        <div className="grid grid-cols-6 gap-2">
          {Object.keys(CATEGORY_ICONS).map((key) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              aria-pressed={icon === key}
              onClick={() => setIcon(key)}
              style={icon === key ? { backgroundColor: CATEGORY_COLORS[color] } : undefined}
              className={clsx('grid aspect-square place-items-center rounded-full', icon === key ? 'ring-2 ring-ink' : 'bg-chip')}
            >
              <CategoryIcon name={key} className="size-5" />
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-2 text-sm font-medium text-muted">Color</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_COLOR_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              aria-label={key}
              aria-pressed={color === key}
              onClick={() => setColor(key)}
              style={{ backgroundColor: CATEGORY_COLORS[key] }}
              className={clsx('size-10 rounded-full', color === key && 'ring-2 ring-ink ring-offset-2')}
            />
          ))}
        </div>
      </fieldset>
      {initial.id && (
        <label className="flex items-center gap-3 text-[15px]">
          <input type="checkbox" className="size-5 accent-ink" checked={archived} onChange={(e) => setArchived(e.target.checked)} />
          Archive (hide when adding transactions)
        </label>
      )}
      {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <Button variant="ghost" onClick={onDone}>Cancel</Button>
        <Button variant="ink" onClick={submit}>{initial.id ? 'Save' : 'Add category'}</Button>
      </div>
    </div>
  )
}
