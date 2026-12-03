import { useLiveQuery } from 'dexie-react-hooks'
import { CheckCircle2, CircleAlert, Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { db } from '@/db/db'
import { useSettings } from '@/db/settings'
import type { CaptureItem } from '@/domain/types'
import { Empty, Screen } from '@/ui/primitives'
import { parseBatch } from './batch'
import { ingestBatch } from './pipeline'

type Outcome = 'saved' | 'review' | 'ignored' | 'failed' | 'working'

function outcome(c: CaptureItem, classifying: boolean): Outcome {
  if (c.status === 'accepted') return 'saved'
  if (c.status === 'dismissed') return 'ignored'
  if (c.status === 'failed') return 'failed'
  if (c.status === 'pending' && classifying) return 'working'
  return 'review'
}

/**
 * Target for automation apps: `/capture/batch#msg one ~~~ msg two`.
 * The fragment never reaches the server and is cleared after reading.
 */
export function BatchCapturePage() {
  const settings = useSettings()
  const [result, setResult] = useState<{ ids: string[]; duplicates: number; received: number }>()
  const started = useRef(false)

  useEffect(() => {
    // Read the fragment once per arrival: on mount, and again if MacroDroid
    // sends a new batch while this page is still open (same-document hash change).
    const take = () => {
      const fragment = window.location.hash
      history.replaceState(history.state, '', window.location.pathname)
      const texts = parseBatch(fragment)
      void ingestBatch(texts).then((r) => setResult({ ...r, received: texts.length }))
    }
    if (!started.current) {
      started.current = true
      take()
    }
    const onHash = () => {
      if (window.location.hash.length > 1) take()
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const items = useLiveQuery(() => (result ? db.captures.bulkGet(result.ids) : []), [result], [])
  const classifying = Boolean(settings.anthropicApiKey && settings.aiAutoClassify)
  const counts: Record<Outcome, number> = { saved: 0, review: 0, ignored: 0, failed: 0, working: 0 }
  for (const c of items) if (c) counts[outcome(c, classifying)]++

  if (!result) {
    return (
      <Screen title="Capturing">
        <p className="flex items-center gap-2 text-muted"><Loader2 className="size-5 animate-spin" /> Reading messages…</p>
      </Screen>
    )
  }

  if (result.received === 0) {
    return (
      <Screen title="Captured">
        <Empty title="Nothing new">No messages came with this link. Check that the MacroDroid variable has text.</Empty>
        <Link to="/" className="mt-6 block rounded-full bg-ink py-4 text-center font-semibold text-white">Done</Link>
      </Screen>
    )
  }

  const done = counts.working === 0
  return (
    <Screen title={done ? 'Captured' : 'Capturing'}>
      <output className="flex items-center gap-2 text-muted">
        {done ? <CheckCircle2 className="size-5 text-gain" /> : <Loader2 className="size-5 animate-spin" />}
        {result.ids.length === 0
          ? 'No new messages'
          : done
          ? `${result.ids.length} ${result.ids.length === 1 ? 'message' : 'messages'} processed`
          : `Classifying ${counts.working} of ${result.ids.length}…`}
      </output>

      <dl className="mt-6 grid grid-cols-2 gap-2.5">
        <Tile label="Saved" value={counts.saved} className="bg-gain-soft" />
        <Tile label="To review" value={counts.review} className="bg-accent-soft" />
        <Tile label="Ignored" value={counts.ignored} className="bg-surface" />
        <Tile label="Already captured" value={result.duplicates} className="bg-surface" />
      </dl>

      {counts.failed > 0 && (
        <p className="mt-4 flex items-center gap-2 text-sm font-medium text-loss">
          <CircleAlert className="size-4" /> {counts.failed} could not be classified. They wait in the inbox.
        </p>
      )}
      {!classifying && (
        <p className="mt-4 text-sm text-muted">AI is off, so messages wait in the inbox. Add your API key in Settings to save them automatically.</p>
      )}

      <div className="mt-8 grid gap-2.5">
        {counts.review + counts.failed > 0 && (
          <Link to="/capture" className="rounded-full bg-accent py-4 text-center font-semibold">Review {counts.review + counts.failed} in inbox</Link>
        )}
        <Link to="/" className="rounded-full bg-ink py-4 text-center font-semibold text-white">Done</Link>
      </div>
    </Screen>
  )
}

function Tile({ label, value, className }: { label: string; value: number; className: string }) {
  return (
    <div className={`rounded-tile p-4 ${className}`}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="text-3xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}
