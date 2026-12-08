import { clsx } from 'clsx'
import { formatDistanceToNow } from 'date-fns'
import { Loader2, Sparkles } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useAccounts, useCaptures, useCategoryMap } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { CaptureItem } from '@/domain/types'
import { Button, inputClass, Screen } from '@/ui/primitives'
import { AccountPrompt } from './AccountPrompt'
import { Analyzing } from './CaptureOutcome'
import { prepareImage } from './image'
import { useClassifying } from './useClassifying'
import { CategoryPicker } from '@/features/transactions/CategoryPicker'
import { acceptCapture, classifyCapture, dismissCapture, ingest, ingestImage, undoAutoHandled } from './pipeline'
import { oldestAccount } from '@/domain/accounts'

export function CapturePage() {
  const settings = useSettings()
  const items = useCaptures(['pending', 'suggested', 'failed'])
  // Movements of one image waiting for the same answer: which account they belong to.
  const needAccount = new Map<string, CaptureItem[]>()
  for (const c of items) {
    if (!c.needsAccount) continue
    const key = c.groupId ?? c.id
    needAccount.set(key, [...(needAccount.get(key) ?? []), c])
  }
  const handled = useCaptures(['accepted', 'dismissed'])
  const [since] = useState(() => Date.now() - 7 * 86_400_000)
  const recentAuto = handled.filter((c) => c.autoHandled && c.receivedAt >= since)
  const autoSaved = recentAuto.filter((c) => c.status === 'accepted')
  const ignored = recentAuto.filter((c) => c.status === 'dismissed')
  return (
    <Screen back title="Inbox">
      {!settings.anthropicApiKey && (
        <p className="mb-4 rounded-tile bg-accent-soft p-4 text-sm">
          AI classification is off. <Link to="/settings" className="font-semibold underline">Add your Anthropic API key</Link> to fill in amount, category and account automatically.
        </p>
      )}
      <p className="text-sm text-muted">
        Movements that couldn't be recorded on their own wait here: a missing amount, an unclear category or an account that doesn't match. Fix what's off and
        save it, or dismiss it.
      </p>

      <h2 className="mt-6 text-lg font-semibold">
        Needs review{items.length > 0 && <span className="ml-2 rounded-full bg-loss px-2 py-0.5 align-middle text-xs font-bold text-white">{items.length}</span>}
      </h2>
      <div className="mt-3 space-y-3">
        {items.length === 0 && (
          <p className="rounded-card bg-surface p-5 text-sm text-muted">
            All clear. When a captured movement looks off or incomplete, it shows up here.
          </p>
        )}
        {[...needAccount].map(([groupId, rows]) => (
          <AccountPrompt key={groupId} items={rows.sort((a, b) => (a.groupIndex ?? 0) - (b.groupIndex ?? 0))} />
        ))}
        {items.filter((c) => !c.needsAccount).map((item) => (
          <CaptureCard key={`${item.id}:${item.status}`} item={item} hasKey={Boolean(settings.anthropicApiKey)} currency={settings.baseCurrency} />
        ))}
      </div>

      {autoSaved.length > 0 && (
        <AutoList title="Added automatically" items={autoSaved} action="Undo" currency={settings.baseCurrency} />
      )}
      {ignored.length > 0 && (
        <AutoList title="Ignored" items={ignored} action="Restore" currency={settings.baseCurrency} />
      )}
    </Screen>
  )
}

function AutoList({ title, items, action, currency }: { title: string; items: CaptureItem[]; action: 'Undo' | 'Restore'; currency: string }) {
  const categories = useCategoryMap()
  return (
    <section className="mt-8">
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="text-xs text-muted">Last 7 days</p>
      <ul className="mt-3 rounded-card bg-surface px-4">
        {items.map((item) => {
          const s = item.suggestion
          const category = s?.categoryId ? categories.get(s.categoryId) : undefined
          return (
            <li key={item.id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
              <div className="min-w-0 flex-1">
                {action === 'Undo' && s ? (
                  <>
                    <p className="truncate font-medium">{s.payee ?? category?.name ?? 'Transaction'}</p>
                    <p className="truncate text-sm text-muted">
                      {item.autoNote ? `${item.autoNote}, ` : category?.name ? `${category.name}, ` : ''}
                      {formatDistanceToNow(item.receivedAt, { addSuffix: true })}
                    </p>
                  </>
                ) : (
                  <>
                    <p className="line-clamp-2 text-sm">{item.text}</p>
                    <p className="text-xs text-muted">{item.autoNote ?? 'Not a transaction'}</p>
                  </>
                )}
              </div>
              {action === 'Undo' && s && (
                <span className={clsx('font-bold tabular-nums', s.type === 'income' && 'text-gain')}>
                  {formatMoney(s.type === 'expense' ? -s.amount : s.amount, currency, { sign: s.type === 'income' })}
                </span>
              )}
              <button type="button" onClick={() => undoAutoHandled(item)} className="rounded-full bg-chip px-3 py-1.5 text-sm font-semibold">
                {action}
              </button>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function CaptureCard({ item, hasKey, currency }: { item: CaptureItem; hasKey: boolean; currency: string }) {
  const accounts = useAccounts()
  const s = item.suggestion
  const [type, setType] = useState<'income' | 'expense'>(s?.type === 'income' ? 'income' : 'expense')
  const [amount, setAmount] = useState(amountInput(s?.amount))
  const [categoryId, setCategoryId] = useState(s?.categoryId ?? '')
  const [accountId, setAccountId] = useState(s?.accountId ?? '')
  const analyzing = useClassifying(item.id)
  const [busy, setBusy] = useState(false)

  const account = accountId || oldestAccount(accounts)?.id || ''
  const parsed = parseAmount(amount)
  const canSave = Boolean(parsed && parsed > 0 && categoryId && account)

  async function classify() {
    setBusy(true)
    await classifyCapture(item.id)
    setBusy(false)
  }

  async function accept() {
    if (!canSave || !parsed) return
    await acceptCapture(item, {
      type,
      amount: parsed,
      accountId: account,
      categoryId,
      ...(s?.payee ? { payee: s.payee } : {}),
      date: s?.date ?? item.receivedAt,
    })
  }

  return (
    <article className="rounded-card bg-surface p-4">
      <div className="flex items-center justify-between text-xs text-muted">
        <span className="capitalize">{item.sourceApp ?? item.origin}</span>
        <span>{formatDistanceToNow(item.receivedAt, { addSuffix: true })}</span>
      </div>
      {item.image ? (
        <img
          src={`data:${item.image.mediaType};base64,${item.image.data}`}
          alt="Captured screenshot"
          className="mt-2 max-h-72 w-full rounded-tile bg-chip object-contain"
        />
      ) : (
        <p className="mt-2 line-clamp-4 text-[15px]">{item.text}</p>
      )}
      {analyzing ? (
        <Analyzing detail={item.image ? 'Reading every movement in the screenshot' : 'Reading the message'} />
      ) : (
        <>
      {item.status === 'failed' && <p className="mt-2 text-sm text-loss">{item.error}</p>}
      {item.reviewReason && item.status === 'suggested' && (
        <p className="mt-2 inline-block rounded-full bg-accent-soft px-2.5 py-0.5 text-xs font-semibold text-accent-ink">{item.reviewReason}</p>
      )}
      {s && !s.isTransaction && <p className="mt-2 text-sm text-muted">This doesn't look like a transaction. Dismiss it or fill it in yourself.</p>}
      {s?.payee && (
        <p className="mt-2 text-sm">
          <span className="text-muted">Payee </span>
          <span className="font-semibold">{s.payee}</span>
          {s.amount > 0 && <span className="text-muted">, {formatMoney(s.amount, s.currency ?? currency)}</span>}
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-2">
        <select aria-label="Type" className={inputClass} value={type} onChange={(e) => { setType(e.target.value as 'income' | 'expense'); setCategoryId('') }}>
          <option value="expense">Expense</option>
          <option value="income">Income</option>
        </select>
        <input aria-label="Amount" className={inputClass} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="Amount" />
        <div className="col-span-2">
          <CategoryPicker kind={type} value={categoryId || undefined} onChange={(id) => setCategoryId(id ?? '')} onCard />
        </div>
        <select aria-label="Account" className={clsx(inputClass, 'col-span-2')} value={account} onChange={(e) => setAccountId(e.target.value)}>
          {accounts.map((a) => (
            <option key={a.id} value={a.id}>{a.name}</option>
          ))}
        </select>
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2">
        <Button variant="ghost" className="h-12 px-3" onClick={() => dismissCapture(item.id)}>Dismiss</Button>
        <Button variant="ghost" className="h-12 px-3" onClick={classify} disabled={!hasKey || busy}>
          {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} {s ? 'Retry' : 'Classify'}
        </Button>
        <Button variant="gain" className="h-12 px-3" onClick={accept} disabled={!canSave}>Save</Button>
      </div>
        </>
      )}
    </article>
  )
}

const SHARE_CACHE = 'dime-box-share'

/** Read and delete images stashed by public/share-target-sw.js. */
async function takeSharedImages(count: number): Promise<Blob[]> {
  if (!('caches' in window) || count <= 0) return []
  const cache = await caches.open(SHARE_CACHE)
  const blobs: Blob[] = []
  for (let i = 0; i < Math.min(count, 10); i++) {
    const key = `/__shared/${i}`
    const res = await cache.match(key)
    if (res) blobs.push(await res.blob())
    await cache.delete(key)
  }
  return blobs
}

/** Target of the PWA Web Share Target: text in the query, images stashed by the service worker. */
export function ShareTargetPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const handled = useRef(false)
  useEffect(() => {
    // Guard against StrictMode's double effect so a share is stored once.
    if (handled.current) return
    handled.current = true
    const go = () => navigate('/capture', { replace: true })
    const images = Number(params.get('images') ?? 0)
    if (images > 0) {
      void (async () => {
        for (const blob of await takeSharedImages(images)) {
          try {
            await ingestImage(await prepareImage(blob))
          } catch {
            // Skip unreadable files; the rest still go through.
          }
        }
      })().finally(go)
      return
    }
    const text = [params.get('title'), params.get('text'), params.get('url')].filter(Boolean).join('\n')
    if (text.trim().length >= 3) ingest({ origin: 'share', text }).finally(go)
    else go()
  }, [params, navigate])
  return <p className="p-6 text-muted">Adding to your inbox…</p>
}
