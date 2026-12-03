import { useLiveQuery } from 'dexie-react-hooks'
import { FileUp, Loader2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { db } from '@/db/db'
import { useAccounts, useCategories } from '@/db/hooks'
import { applyMyMoneyImport } from '@/db/importMyMoney'
import { useSettings } from '@/db/settings'
import {
  defaultAccountMapping,
  myMoneyAccountNames,
  parseMyMoneyCsv,
  planMyMoneyImport,
  type ParsedMyMoney,
} from '@/domain/myMoneyCsv'
import { Button, Card, inputClass, Screen } from '@/ui/primitives'

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const n = (x: number) => x.toLocaleString()

/** Settings → Import from My Money: adds a My Money CSV export to the current data. */
export function ImportMyMoneyPage() {
  const settings = useSettings()
  const accounts = useAccounts()
  const categories = useCategories()
  const existing = useLiveQuery(() => db.transactions.toArray(), [])
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<{ name: string; parsed: ParsedMyMoney }>()
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string>()

  const names = useMemo(() => (file ? myMoneyAccountNames(file.parsed.rows) : []), [file])
  const plan = useMemo(() => {
    if (!file || !existing) return undefined
    return planMyMoneyImport(file.parsed.rows, { accounts, categories, accountMapping: mapping, currency: settings.baseCurrency, existing })
  }, [file, existing, accounts, categories, mapping, settings.baseCurrency])

  async function pick(f: File) {
    setError(undefined)
    setDone(undefined)
    try {
      const parsed = parseMyMoneyCsv(await f.text())
      if (parsed.rows.length === 0) throw new Error('No movements found in this file.')
      setFile({ name: f.name, parsed })
      setMapping(defaultAccountMapping(myMoneyAccountNames(parsed.rows), accounts))
    } catch (err) {
      setFile(undefined)
      setError(err instanceof Error ? err.message : 'Could not read this file.')
    }
  }

  async function run() {
    if (!plan) return
    setBusy(true)
    setError(undefined)
    try {
      await applyMyMoneyImport(plan)
      setDone(`Imported ${n(plan.transactions.length)} movements${plan.skipped ? `, skipped ${n(plan.skipped)} already here` : ''}.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed. Nothing was changed.')
    } finally {
      setBusy(false)
    }
  }

  const rows = file?.parsed.rows ?? []
  const count = (t: string) => rows.filter((r) => r.type === t).length
  const dates = rows.map((r) => r.date)

  return (
    <Screen back title="Import from My Money">
      <div className="space-y-4">
        <p className="text-sm text-muted">
          Export your data as CSV in My Money and pick the file here. Movements are added to what you already have. Importing the same file again skips what's
          already here.
        </p>
        <input
          ref={fileRef}
          type="file"
          accept=".csv,text/csv,text/comma-separated-values,text/plain"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            if (f) void pick(f)
            e.target.value = ''
          }}
        />
        <Button variant={file ? 'ghost' : 'gain'} className="w-full" onClick={() => fileRef.current?.click()}>
          <FileUp className="size-5" /> {file ? 'Choose another file' : 'Choose CSV file'}
        </Button>
        {error && <p role="alert" className="text-sm font-medium text-loss">{error}</p>}

        {file && (
          <Card className="space-y-1">
            <p className="font-semibold">{file.name}</p>
            <p className="text-sm">
              {n(rows.length)} movements: {n(count('expense'))} expenses, {n(count('income'))} income, {n(count('transfer'))} transfers
            </p>
            <p className="text-sm text-muted">
              {dateFmt.format(Math.min(...dates))} to {dateFmt.format(Math.max(...dates))}
            </p>
            {file.parsed.invalidLines.length > 0 && (
              <p className="text-sm font-medium text-loss">
                {n(file.parsed.invalidLines.length)} lines can't be read and will be left out (line {file.parsed.invalidLines.slice(0, 5).join(', ')}
                {file.parsed.invalidLines.length > 5 ? '…' : ''}).
              </p>
            )}
          </Card>
        )}

        {file && !done && (
          <Card className="space-y-3">
            <h2 className="text-lg font-semibold">Accounts</h2>
            <p className="text-sm text-muted">Pick where each My Money account goes. New ones start with a balance of 0.</p>
            {names.map((name) => (
              <label key={name} className="block">
                <span className="mb-1 block text-sm font-semibold">{name}</span>
                <select className={inputClass} value={mapping[name] ?? ''} onChange={(e) => setMapping({ ...mapping, [name]: e.target.value })}>
                  <option value="">New account "{name}"</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      Add to {a.name}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </Card>
        )}

        {plan && !done && (
          <Card className="space-y-3">
            <p className="text-sm">
              Adds <b>{n(plan.transactions.length)}</b> movements, {n(plan.accounts.length)} new accounts and {n(plan.categories.length)} new categories
              {plan.categories.length > 0 && <span className="text-muted"> ({plan.categories.map((c) => c.name).join(', ')})</span>}.
              {plan.skipped > 0 && <> {n(plan.skipped)} are already here and will be skipped.</>}
            </p>
            <Button variant="gain" className="w-full" disabled={busy || plan.transactions.length === 0} onClick={run}>
              {busy && <Loader2 className="size-5 animate-spin" />} Import {n(plan.transactions.length)} movements
            </Button>
          </Card>
        )}

        {done && (
          <Card className="space-y-2 bg-gain-soft">
            <output className="block font-semibold">{done}</output>
            <p className="text-sm">
              Compare each balance with My Money. If one differs, set its starting balance in{' '}
              <Link to="/accounts" className="font-semibold underline">
                Accounts
              </Link>
              .
            </p>
          </Card>
        )}
      </div>
    </Screen>
  )
}
