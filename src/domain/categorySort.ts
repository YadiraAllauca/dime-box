import { z } from 'zod'
import type { Category, CategoryKind, Minor, Transaction } from './types'

/**
 * Sorting the movements that sit in catch-all categories ("Other Expense", "Other Income"):
 * grouped by payee on the device, matched against what the user already did with that payee,
 * and only what is left goes to Claude. Everything Claude returns is checked before it is shown.
 */

const CATCH_ALL = /^(other|others|misc|miscellaneous|uncategori[sz]ed|unsorted|general|otros?|varios|sin categor[ií]a)\b/i

/** A category that names nothing: a limit or a report line on it says nothing either. */
export function isCatchAll(category: Pick<Category, 'name'>): boolean {
  return CATCH_ALL.test(category.name.trim())
}

/**
 * "UBER *TRIP 8842 HELP.UBER.COM" and "Uber trip" are the same payee: lower case, no accents,
 * no digits, references or punctuation, and only the first three words.
 */
export function normalizePayee(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b[\w.-]+\.(com|net|org|io|co|ec)\b/g, ' ')
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1)
    .slice(0, 3)
    .join(' ')
}

export interface SortGroup {
  /** Stable across runs: type and normalized payee. */
  id: string
  /** Short key for Claude, unique in one run ("g1"). */
  key: string
  type: CategoryKind
  /** The payee or note as the user wrote it, from the most recent movement. */
  label: string
  txIds: string[]
  total: Minor
  typical: Minor
  /** YYYY-MM of the first and last movement. */
  firstMonth: string
  lastMonth: string
  /** Category this payee already goes to elsewhere in the ledger: no need to ask Claude. */
  knownCategoryId?: string
}

type SortTx = Pick<Transaction, 'id' | 'type' | 'amount' | 'date' | 'categoryId' | 'payee' | 'note' | 'debtId' | 'loanId'>

const month = (date: number) => {
  const d = new Date(date)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}

const median = (values: number[]) => {
  const s = [...values].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid]! : Math.round((s[mid - 1]! + s[mid]!) / 2)
}

/**
 * Catch-all movements grouped by type and payee, biggest total first. Movements with no payee or note
 * are left out (there is nothing to sort them by), and so are debt and loan movements, whose category the app sets.
 */
export function sortGroups(txs: readonly SortTx[], categories: readonly Pick<Category, 'id' | 'name' | 'kind' | 'archived'>[]): SortGroup[] {
  const catchAll = new Set(categories.filter(isCatchAll).map((c) => c.id))
  const real = new Map(categories.filter((c) => !c.archived && !isCatchAll(c)).map((c) => [c.id, c.kind]))
  const buckets = new Map<string, SortTx[]>()
  /** payee → category → times used, from movements the user already sorted. */
  const habits = new Map<string, Map<string, number>>()

  for (const t of txs) {
    if (t.type === 'transfer' || !t.categoryId || t.debtId || t.loanId) continue
    const name = normalizePayee(t.payee || t.note || '')
    if (!name) continue
    const id = `${t.type}:${name}`
    if (catchAll.has(t.categoryId)) {
      const list = buckets.get(id)
      if (list) list.push(t)
      else buckets.set(id, [t])
    } else if (real.get(t.categoryId) === t.type) {
      const used = habits.get(id) ?? new Map<string, number>()
      used.set(t.categoryId, (used.get(t.categoryId) ?? 0) + 1)
      habits.set(id, used)
    }
  }

  return [...buckets]
    .map(([id, list]) => {
      const latest = list.reduce((a, b) => (b.date > a.date ? b : a))
      const dates = list.map((t) => t.date)
      const used = [...(habits.get(id) ?? [])].sort((a, b) => b[1] - a[1])
      const usedTotal = used.reduce((s, [, n]) => s + n, 0)
      // One category has to clearly win: a payee split between two categories is not a habit.
      const known = used[0] && used[0][1] * 10 >= usedTotal * 6 ? used[0][0] : undefined
      return {
        id,
        type: latest.type as CategoryKind,
        label: (latest.payee || latest.note || '').trim().slice(0, 60),
        txIds: list.map((t) => t.id),
        total: list.reduce((s, t) => s + t.amount, 0),
        typical: median(list.map((t) => t.amount)),
        firstMonth: month(Math.min(...dates)),
        lastMonth: month(Math.max(...dates)),
        ...(known ? { knownCategoryId: known } : {}),
      }
    })
    .sort((a, b) => b.total - a.total || a.label.localeCompare(b.label))
    .map((g, i) => ({ key: `g${i + 1}`, ...g }))
}

/** Share of average monthly spending that sits in catch-all categories, 0..1. */
export function unsortedShare(
  byCategory: readonly { categoryId: string; average: Minor }[],
  spending: Minor,
  categories: readonly Pick<Category, 'id' | 'name'>[],
): { amount: Minor; share: number } {
  const catchAll = new Set(categories.filter(isCatchAll).map((c) => c.id))
  const amount = byCategory.filter((c) => catchAll.has(c.categoryId)).reduce((s, c) => s + c.average, 0)
  return { amount, share: spending > 0 ? amount / spending : 0 }
}

/** Most groups Claude is asked about in one run; the rest wait for the next. */
export const MAX_GROUPS = 300

export const SortOutputSchema = z.object({
  new_categories: z
    .array(
      z.object({
        key: z.string().describe('Your own short key for it, e.g. "n1".'),
        name: z.string().describe('Two or three words at most, Title Case, in the language of the existing categories.'),
        kind: z.enum(['expense', 'income']),
        icon: z.string().describe('One of the provided icon names.'),
      }),
    )
    .describe('Categories worth creating. Empty when the existing ones are enough.'),
  assignments: z
    .array(
      z.object({
        group: z.string().describe('One of the provided group keys.'),
        target: z.string().describe('An existing category id, a new category key, or "leave" when you cannot tell.'),
      }),
    )
    .describe('One per group.'),
})
export type SortOutput = z.infer<typeof SortOutputSchema>

export interface SortRequest {
  currency: string
  groups: readonly SortGroup[]
  categories: readonly Pick<Category, 'id' | 'name' | 'kind'>[]
  icons: readonly string[]
}

const money = (minor: Minor) => (minor / 100).toFixed(2)

/** The user message. Groups only: no account names, balances, or anything outside the catch-all categories. */
export function sortPrompt(r: SortRequest): string {
  return [
    `Currency: ${r.currency}.`,
    '',
    'Existing categories (id | kind | name):',
    ...r.categories.map((c) => `${c.id} | ${c.kind} | ${c.name}`),
    '',
    `Icons: ${r.icons.join(', ')}`,
    '',
    'Groups to sort (key | kind | payee or note | movements | total | typical amount | first month | last month):',
    ...r.groups.map((g) => `${g.key} | ${g.type} | ${g.label} | ${g.txIds.length} | ${money(g.total)} | ${money(g.typical)} | ${g.firstMonth} | ${g.lastMonth}`),
  ].join('\n')
}

export const SORT_SYSTEM = `You are sorting one person's unsorted movements in their personal budget app. Each row is a group of movements with the same payee or note that currently sits in a catch-all category like "Other Expense". Decide where each group belongs so the person can budget it and see it in reports. They review your proposal and apply it in one tap, so a wrong guess costs them a correction and a "leave" costs them nothing.

How to decide:
- Use an existing category whenever one fits. The payee text is often a card statement descriptor, a bank's wording, or a note in Spanish or English: read it for what the business or the purpose is.
- The amounts help. The same amount every month is a subscription, a bill or rent. Many small amounts at a food place is eating out. A large one-off is not a habit.
- A group's kind must match its category's kind: expense groups go to expense categories, income groups to income categories.
- Create a new category only when the existing ones do not fit and it will hold real money: several groups, or one group with many movements or a large total. Name it the way the existing ones are named, short and concrete ("Rides", "Coffee", "Bank Fees"). Never create another catch-all ("Various", "Misc", "Other"), and never one that overlaps an existing category.
- When the text does not say what it is (a person's name, a bare reference number, a transfer description), answer "leave". Do not guess from the amount alone.
- Give every group exactly one assignment.`

/** A category the proposal wants to create. `key` is `new:<n>` so it can't collide with a category id. */
export interface NewCategory {
  key: string
  name: string
  kind: CategoryKind
  icon: string
}

export interface SortProposal {
  newCategories: NewCategory[]
  /** Group key → existing category id or a `NewCategory.key`. Groups to leave are absent. */
  targets: Map<string, string>
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

/**
 * Keep only what holds against on-device data: known groups, active non-catch-all targets of the group's kind,
 * new categories that don't repeat an existing name (those reuse the existing one), and no new category without groups.
 */
export function validateSort(
  out: SortOutput,
  ctx: { groups: readonly SortGroup[]; categories: readonly Pick<Category, 'id' | 'name' | 'kind' | 'archived'>[]; icons: readonly string[] },
): SortProposal {
  const active = ctx.categories.filter((c) => !c.archived)
  const usable = new Map(active.filter((c) => !isCatchAll(c)).map((c) => [c.id, c.kind]))
  const groups = new Map(ctx.groups.map((g) => [g.key, g]))
  const icons = new Set(ctx.icons)

  /** Model key → where it really points: an existing id, or a new category. */
  const resolved = new Map<string, { id: string; kind: CategoryKind } | NewCategory>()
  const fresh: NewCategory[] = []
  for (const n of out.new_categories) {
    const name = n.name.trim().replace(/\s+/g, ' ').slice(0, 30)
    if (!name || resolved.has(n.key) || usable.has(n.key) || isCatchAll({ name })) continue
    const existing = active.find((c) => c.kind === n.kind && sameName(c.name, name))
    if (existing) {
      if (usable.has(existing.id)) resolved.set(n.key, { id: existing.id, kind: existing.kind })
      continue
    }
    const twin = fresh.find((f) => f.kind === n.kind && sameName(f.name, name))
    const made = twin ?? { key: `new:${fresh.length + 1}`, name, kind: n.kind, icon: icons.has(n.icon) ? n.icon : 'circle-ellipsis' }
    if (!twin) fresh.push(made)
    resolved.set(n.key, made)
  }

  const targets = new Map<string, string>()
  for (const a of out.assignments) {
    const group = groups.get(a.group)
    if (!group || targets.has(a.group)) continue
    const existingKind = usable.get(a.target)
    if (existingKind !== undefined) {
      if (existingKind === group.type) targets.set(a.group, a.target)
      continue
    }
    const r = resolved.get(a.target)
    if (r && r.kind === group.type) targets.set(a.group, 'key' in r ? r.key : r.id)
  }

  const used = new Set(targets.values())
  return { newCategories: fresh.filter((n) => used.has(n.key)), targets }
}

/** What "undo" needs: which categories the batch created and where each movement was before. */
export const SortUndoSchema = z.object({
  appliedAt: z.number(),
  createdCategoryIds: z.array(z.string()),
  moves: z.array(z.object({ id: z.string(), from: z.string(), to: z.string() })),
})
export type SortUndo = z.infer<typeof SortUndoSchema>
