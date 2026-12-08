import { format } from 'date-fns'
import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '@/db/db'
import { useCategoryMap } from '@/db/hooks'
import { linkDebtPayments } from '@/db/repo'
import { linkEffect, paymentCandidates } from '@/domain/debts'
import { filterTransactions } from '@/domain/ledger'
import { formatMoney } from '@/domain/money'
import type { Debt, Transaction } from '@/domain/types'
import { FormActions, FormCard, FormError, FormSummary } from '@/ui/form'
import { inputClass } from '@/ui/primitives'

/** Rows drawn at first, and added by "Show more". */
const PAGE = 20

/** Pick expenses already recorded and count them as payments of this debt. */
export function LinkPaymentsForm({ debt, payments, currency, onDone }: { debt: Debt; payments: readonly Transaction[]; currency: string; onDone: () => void }) {
  const categories = useCategoryMap()
  const expenses = useLiveQuery(() => db.transactions.where('type').equals('expense').toArray(), [])
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(PAGE)
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set())
  const [error, setError] = useState<string>()

  const candidates = useMemo(() => paymentCandidates(debt, expenses ?? []), [debt, expenses])
  const matches = useMemo(() => filterTransactions(candidates, { query }, (id) => categories.get(id)?.name), [candidates, query, categories])
  // From all candidates, not the matches: a new search keeps what was already picked.
  const picked = candidates.filter((t) => selected.has(t.id))
  const effect = linkEffect(debt, payments, picked)

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (!next.delete(id)) next.add(id)
      return next
    })
  }

  async function submit() {
    setError(undefined)
    try {
      await linkDebtPayments(debt.id, picked.map((t) => t.id))
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard title="Link existing payments" className="mt-4">
      <p className="text-sm text-muted">Pick the expenses that paid this debt. They stay as they are and aren't recorded twice.</p>
      <input
        type="search"
        className={inputClass}
        value={query}
        onChange={(e) => { setQuery(e.target.value); setShown(PAGE) }}
        placeholder="Search expenses"
        aria-label="Search expenses"
        autoComplete="off"
      />

      {expenses && matches.length === 0 && (
        <p className="text-sm text-muted">{candidates.length === 0 ? 'There are no expenses to link.' : 'No expense matches.'}</p>
      )}
      {matches.length > 0 && (
        <div className="max-h-96 overflow-y-auto">
          <ul aria-label="Expenses">
            {matches.slice(0, shown).map((t) => {
              const category = t.categoryId ? categories.get(t.categoryId)?.name : undefined
              return (
                <li key={t.id} className="border-b border-line last:border-b-0">
                  <label className="flex items-center gap-3 py-3">
                    <input type="checkbox" className="size-5 shrink-0 accent-ink" checked={selected.has(t.id)} onChange={() => toggle(t.id)} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.payee || category || 'Expense'}</span>
                      <span className="block truncate text-sm text-muted">{[format(t.date, 'd MMM yyyy'), t.note || (t.payee && category)].filter(Boolean).join(' · ')}</span>
                    </span>
                    <span className="font-bold tabular-nums">{formatMoney(t.amount, currency)}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          {matches.length > shown && (
            <button type="button" className="w-full py-3 text-sm font-semibold" onClick={() => setShown((n) => n + PAGE)}>Show more</button>
          )}
        </div>
      )}

      {picked.length > 0 && (
        <FormSummary tone="accent">
          You'll owe {formatMoney(effect.status.owed, currency)} after linking.
          {effect.moved && ` The borrowed date moves back to ${format(effect.startDate, 'd MMM yyyy')}, the first payment you picked.`}
        </FormSummary>
      )}
      <FormError message={error} />
      <FormActions onCancel={onDone} submitLabel={picked.length > 0 ? `Link ${picked.length}` : 'Link'} onSubmit={submit} ready={picked.length > 0} />
    </FormCard>
  )
}
