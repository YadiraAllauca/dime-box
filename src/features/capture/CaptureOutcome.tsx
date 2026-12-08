import { useLiveQuery } from 'dexie-react-hooks'
import { Loader2 } from 'lucide-react'
import { Link } from 'react-router'
import { db } from '@/db/db'
import { useAccountMap, useCategoryMap } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { formatMoney } from '@/domain/money'
import { AccountPrompt } from './AccountPrompt'
import { undoAutoHandled } from './pipeline'
import { useClassifying } from './useClassifying'

/**
 * Live result of one capture and everything split from it (voice sentence,
 * screenshot): saved transactions with Edit / Undo, and what needs review.
 */
export function CaptureOutcome({ id, working = 'Reading what you said' }: { id: string; working?: string }) {
  const settings = useSettings()
  const hasKey = Boolean(settings.anthropicApiKey)
  const currency = settings.baseCurrency
  const group = useLiveQuery(async () => {
    const first = await db.captures.get(id)
    if (!first) return []
    const same = await db.captures.where('receivedAt').equals(first.receivedAt).toArray()
    return [first, ...same.filter((c) => c.groupId === id).sort((a, b) => (a.groupIndex ?? 0) - (b.groupIndex ?? 0))]
  }, [id])
  const txIds = (group ?? []).map((c) => c.transactionId).filter((t): t is string => Boolean(t))
  const txs = useLiveQuery(() => db.transactions.bulkGet(txIds), [txIds.join()])
  const categories = useCategoryMap()
  const analyzing = useClassifying(id)
  const accounts = useAccountMap()
  if (!group?.length) return null

  const box = 'mt-6 rounded-card p-5'
  if (analyzing || (group[0]!.status === 'pending' && hasKey && settings.aiAutoClassify)) {
    return <Analyzing detail={working} />
  }

  const saved = group.filter((c) => c.status === 'accepted' && c.transactionId)
  const needAccount = group.filter((c) => c.needsAccount)
  const review = group.filter((c) => !c.needsAccount && (c.status === 'suggested' || c.status === 'pending' || c.status === 'failed'))
  const nothing = group.every((c) => c.status === 'dismissed')

  return (
    <div className="mt-6 space-y-3">
      {needAccount.length > 0 && <AccountPrompt items={needAccount} />}
      {saved.length > 0 && (
        <div className={`${box} bg-gain-soft`}>
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">Saved {saved.length > 1 ? saved.length : ''}</p>
            {saved.length > 1 && (
              <button type="button" onClick={() => void Promise.all(saved.map((c) => undoAutoHandled(c)))} className="rounded-full bg-surface px-3 py-1.5 text-sm font-semibold">
                Undo all
              </button>
            )}
          </div>
          <ul className="mt-2 divide-y divide-ink/10">
            {saved.map((c) => {
              const tx = txs?.find((t) => t?.id === c.transactionId)
              if (!tx) return null
              const label =
                tx.type === 'transfer'
                  ? `${accounts.get(tx.accountId)?.name ?? 'Account'} → ${tx.toAccountId ? accounts.get(tx.toAccountId)?.name ?? 'Account' : ''}`
                  : [tx.payee, tx.categoryId ? categories.get(tx.categoryId)?.name : undefined].filter(Boolean).join(' · ')
              return (
                <li key={c.id} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xl font-bold tabular-nums">
                      {formatMoney(tx.type === 'expense' ? -tx.amount : tx.amount, currency, { sign: tx.type === 'income' })}
                    </p>
                    <p className="truncate text-sm">{label}</p>
                    <p className="truncate text-xs text-muted">{tx.type === 'transfer' ? 'Transfer' : accounts.get(tx.accountId)?.name}</p>
                  </div>
                  <Link to={`/transactions/${tx.id}`} className="rounded-full bg-surface px-3 py-1.5 text-sm font-semibold">Edit</Link>
                  <button type="button" onClick={() => void undoAutoHandled(c)} className="rounded-full bg-surface px-3 py-1.5 text-sm font-semibold">Undo</button>
                </li>
              )
            })}
          </ul>
        </div>
      )}
      {review.length > 0 && (
        <div className={`${box} bg-accent-soft`}>
          <p className="font-medium">
            {group.some((c) => c.status === 'failed')
              ? 'Could not classify it.'
              : hasKey
                ? `${review.length} ${review.length === 1 ? 'needs' : 'need'} a quick check.`
                : 'Saved to your inbox. Add your API key in Settings to record it automatically.'}
          </p>
          <Link to="/capture" className="mt-3 inline-block rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white">Open inbox</Link>
        </div>
      )}
      {nothing && <p className={`${box} bg-surface`}>No transactions found. Make sure the amount is visible or said.</p>}
    </div>
  )
}

/** Prominent progress card shown until Claude's answer arrives. */
export function Analyzing({ detail }: { detail: string }) {
  return (
    <output className="mt-6 flex items-center gap-4 rounded-card bg-surface p-5">
      <span className="grid size-12 shrink-0 place-items-center rounded-full bg-gain-soft">
        <Loader2 className="size-6 animate-spin" />
      </span>
      <span>
        <span className="block font-semibold">Analyzing…</span>
        <span className="block text-sm text-muted">{detail}</span>
      </span>
    </output>
  )
}
