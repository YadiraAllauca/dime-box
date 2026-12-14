import { clsx } from 'clsx'
import { Check, Loader2, Pencil, Sparkles, Undo2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useCategories, useCategoryMap, useTransactions } from '@/db/hooks'
import { applySort, undoSort } from '@/db/repo'
import { useSettings } from '@/db/settings'
import { MAX_GROUPS, SortUndoSchema, isCatchAll, sortGroups, validateSort, type NewCategory, type SortGroup } from '@/domain/categorySort'
import { formatMoney } from '@/domain/money'
import { AiNotConfiguredError } from '@/features/ai/errors'
import { CategorySheet } from '@/features/transactions/CategorySheet'
import { categoryFill } from '@/ui/categoryColors'
import { CATEGORY_ICONS } from '@/ui/categoryIcons'
import { Button, Empty, IconTile, Screen } from '@/ui/primitives'

const ICONS = Object.keys(CATEGORY_ICONS)

/** `/sort`: move what sits in "Other" into real categories, by payee, in one tap. */
export function SortPage() {
  const settings = useSettings()
  const categories = useCategories()
  const categoryMap = useCategoryMap()
  const txs = useTransactions()
  const groups = useMemo(() => sortGroups(txs, categories), [txs, categories])

  /** Claude's answer, by group id. New categories live here until applied. */
  const [proposal, setProposal] = useState<{ newCategories: NewCategory[]; targets: Map<string, string> }>()
  /** The user's own pick per group id; wins over everything. */
  const [picked, setPicked] = useState<ReadonlyMap<string, string>>(new Map())
  const [off, setOff] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState<SortGroup>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<{ message: string; needsKey: boolean }>()

  const undo = SortUndoSchema.safeParse(settings.lastCategorySort)
  const newByKey = new Map((proposal?.newCategories ?? []).map((n) => [n.key, n]))
  const targetOf = (g: SortGroup) => picked.get(g.id) ?? g.knownCategoryId ?? proposal?.targets.get(g.id)
  const describe = (target: string) => {
    const made = newByKey.get(target)
    if (made) return { name: made.name, icon: made.icon, fill: undefined, isNew: true }
    const c = categoryMap.get(target)
    return c ? { name: c.name, icon: c.icon, fill: categoryFill(c), isNew: false } : undefined
  }

  const sections = new Map<string, SortGroup[]>()
  const loose: SortGroup[] = []
  for (const g of groups) {
    const target = targetOf(g)
    if (!target || !describe(target)) loose.push(g)
    else sections.set(target, [...(sections.get(target) ?? []), g])
  }
  const chosen = [...sections].flatMap(([target, list]) => list.filter((g) => !off.has(g.id)).map((g) => ({ txIds: g.txIds, target })))
  const chosenCount = chosen.reduce((s, m) => s + m.txIds.length, 0)

  async function ask() {
    setBusy(true)
    setError(undefined)
    try {
      const asked = loose.slice(0, MAX_GROUPS)
      const active = categories.filter((c) => !c.archived)
      const { requestSort } = await import('@/features/ai/sorter')
      const out = await requestSort(
        { currency: settings.baseCurrency, groups: asked, categories: active.filter((c) => !isCatchAll(c)), icons: ICONS },
        { apiKey: settings.anthropicApiKey, model: settings.aiModel },
      )
      const valid = validateSort(out, { groups: asked, categories, icons: ICONS })
      const idOf = new Map(asked.map((g) => [g.key, g.id]))
      setProposal({ newCategories: valid.newCategories, targets: new Map([...valid.targets].map(([key, target]) => [idOf.get(key)!, target])) })
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : String(e), needsKey: e instanceof AiNotConfiguredError })
    } finally {
      setBusy(false)
    }
  }

  async function apply() {
    setError(undefined)
    try {
      await applySort({ newCategories: proposal?.newCategories ?? [], moves: chosen })
      // The applied groups are gone from the list; what was left out starts clean.
      setProposal(undefined)
      setOff(new Set())
    } catch (e) {
      setError({ message: e instanceof Error ? e.message : String(e), needsKey: false })
    }
  }

  const row = (g: SortGroup, sorted: boolean) => {
    const on = sorted && !off.has(g.id)
    return (
      <li key={g.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
        {sorted && (
          <input
            type="checkbox"
            aria-label={`Move ${g.label}`}
            className="size-5 shrink-0 accent-ink"
            checked={on}
            onChange={() => {
              const next = new Set(off)
              if (on) next.add(g.id)
              else next.delete(g.id)
              setOff(next)
            }}
          />
        )}
        <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" onClick={() => setEditing(g)} aria-label={`Change category for ${g.label}`}>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium">{g.label}</span>
            <span className="block text-sm text-muted tabular-nums">
              {g.txIds.length} · {formatMoney(g.total, settings.baseCurrency)}
            </span>
          </span>
          <Pencil className="size-4 shrink-0 text-muted" aria-hidden />
        </button>
      </li>
    )
  }

  return (
    <Screen back title="Sort Others">
      {undo.success && undo.data.moves.length > 0 && (
        <div className="mb-4 flex items-center justify-between gap-3 rounded-card bg-gain-soft p-4">
          <p className="flex items-center gap-2 font-semibold">
            <Check className="size-5" aria-hidden /> Moved {undo.data.moves.length}
          </p>
          <Button variant="ghost" onClick={() => void undoSort()}>
            <Undo2 className="size-4" aria-hidden /> Undo
          </Button>
        </div>
      )}

      {groups.length === 0 && <Empty title="All sorted" />}

      {[...sections].map(([target, list]) => {
        const d = describe(target)!
        return (
          <section key={target} className="mb-4 rounded-card bg-surface p-4">
            <h2 className="flex items-center gap-3 font-semibold">
              <IconTile icon={d.icon} {...(d.fill ? { fill: d.fill } : {})} />
              <span className="min-w-0 flex-1 truncate">{d.name}</span>
              {d.isNew && <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-xs font-semibold">New</span>}
            </h2>
            <ul className="mt-2">{list.map((g) => row(g, true))}</ul>
          </section>
        )
      })}

      {loose.length > 0 && (
        <section className="mb-4 rounded-card bg-surface p-4">
          <h2 className="font-semibold">Unsorted · {loose.length}</h2>
          <ul className="mt-2">{loose.map((g) => row(g, false))}</ul>
          <Button variant="accent" className="mt-3 w-full" disabled={busy} onClick={() => void ask()}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : <Sparkles className="size-5" aria-hidden />} Ask Claude
          </Button>
          <p className="mt-2 text-center text-xs text-muted">Sends payee, count and totals of these.</p>
        </section>
      )}

      {error && (
        <p role="alert" className="mb-4 text-sm font-medium text-loss">
          {error.message} {error.needsKey && <Link to="/settings" className="underline">Open Settings</Link>}
        </p>
      )}

      {chosenCount > 0 && (
        <div className={clsx('sticky bottom-24 z-10')}>
          <Button className="w-full shadow-lg" onClick={() => void apply()}>
            Move {chosenCount}
          </Button>
        </div>
      )}

      <CategorySheet
        open={Boolean(editing)}
        onClose={() => setEditing(undefined)}
        kind={editing?.type ?? 'expense'}
        offered={categories.filter((c) => !isCatchAll(c))}
        existing={categories}
        value={editing ? picked.get(editing.id) : undefined}
        onPick={(id) => {
          if (editing) {
            setPicked(new Map(picked).set(editing.id, id))
            const next = new Set(off)
            next.delete(editing.id)
            setOff(next)
          }
          setEditing(undefined)
        }}
      />
    </Screen>
  )
}
