import { useLiveQuery } from 'dexie-react-hooks'
import { FileUp, Info, Loader2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { db } from '@/db/db'
import { useAccounts, useCategories } from '@/db/hooks'
import { applyCsvImport } from '@/db/importCsv'
import { useSettings } from '@/db/settings'
import { parseAmount } from '@/domain/money'
import type { Minor } from '@/domain/types'
import {
  defaultAccountMapping,
  csvAccountNames,
  parseTransactionsCsv,
  planCsvImport,
  type ParsedCsv,
} from '@/domain/csvImport'
import { Button, Card, inputClass, Screen } from '@/ui/primitives'

/** Shown by the (i) button: the columns and values the import reads. */
const SAMPLE_CSV = [
  '"TIME","TYPE","AMOUNT","CATEGORY","ACCOUNT","NOTES"',
  '"Jan 06, 2025 7:40 PM","(-) Expense","7.50","Food","CASH","lunch"',
  '"Jan 07, 2025 9:00 AM","(+) Income","1,200.00","Salary","BANK",""',
  '"Jan 08, 2025 6:15 PM","(*) Transfer","50.00","","BANK->SAVINGS",""',
].join('\n')

const dateFmt = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
const n = (x: number) => x.toLocaleString()

/** Settings → Import from CSV: adds a transactions CSV to the current data. */
export function ImportCsvPage() {
  const settings = useSettings()
  const accounts = useAccounts()
  const categories = useCategories()
  const existing = useLiveQuery(() => db.transactions.toArray(), [])
  const fileRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<{ name: string; parsed: ParsedCsv }>()
  const [mapping, setMapping] = useState<Record<string, string>>({})
  /** Typed current balance per file account; empty means "don't touch the starting balance". */
  const [balances, setBalances] = useState<Record<string, string>>({})
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<string>()
  const [showFormat, setShowFormat] = useState(false)

  const names = useMemo(() => (file ? csvAccountNames(file.parsed.rows) : []), [file])
  const targets = useMemo(() => {
    const out: Record<string, Minor> = {}
    const invalid: string[] = []
    for (const [name, text] of Object.entries(balances)) {
      if (!text.trim()) continue
      const value = parseAmount(text)
      if (value === null) invalid.push(name)
      else out[name] = value
    }
    return { values: out, invalid }
  }, [balances])
  const plan = useMemo(() => {
    if (!file || !existing) return undefined
    return planCsvImport(file.parsed.rows, {
      accounts,
      categories,
      accountMapping: mapping,
      currency: settings.baseCurrency,
      existing,
      targetBalances: targets.values,
    })
  }, [file, existing, accounts, categories, mapping, settings.baseCurrency, targets.values])
  const balancesSet = Object.keys(targets.values).length

  async function pick(f: File) {
    setError(undefined)
    setDone(undefined)
    try {
      const parsed = parseTransactionsCsv(await f.text())
      if (parsed.rows.length === 0) throw new Error('No movements found in this file.')
      setFile({ name: f.name, parsed })
      setMapping(defaultAccountMapping(csvAccountNames(parsed.rows), accounts))
      setBalances({})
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
      await applyCsvImport(plan)
      setDone(
        `Imported ${n(plan.transactions.length)} movements${plan.skipped ? `, skipped ${n(plan.skipped)} already here` : ''}${balancesSet ? `, set ${n(balancesSet)} starting balances` : ''}.`,
      )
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
    <Screen back title="Import from CSV">
      <div className="space-y-4">
        <div className="flex items-start gap-2">
          <p className="flex-1 text-sm text-muted">
            Pick a CSV with TIME, TYPE, AMOUNT, CATEGORY, ACCOUNT and NOTES columns. Movements are added to what you already have. Importing the same file again
            skips what's already here.
          </p>
          <button
            type="button"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-chip text-ink"
            aria-label="CSV format"
            aria-expanded={showFormat}
            aria-controls="csv-format"
            onClick={() => setShowFormat((v) => !v)}
          >
            <Info className="size-5" />
          </button>
        </div>
        {showFormat && (
          <div id="csv-format">
            <Card className="space-y-3">
              <h2 className="text-lg font-semibold">CSV format</h2>
              <pre className="overflow-x-auto rounded-tile bg-chip p-3 font-mono text-xs leading-relaxed">{SAMPLE_CSV}</pre>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                <li>The first line holds the column names. NOTES and CATEGORY can be empty.</li>
                <li>TIME: month, day, year and time, like "Jan 06, 2025 7:40 PM".</li>
                <li>TYPE: "(-) Expense", "(+) Income" or "(*) Transfer".</li>
                <li>AMOUNT: always positive; the type gives the sign.</li>
                <li>ACCOUNT: the account name. For a transfer, "FROM{'->'}TO".</li>
                <li>Lines that don't follow this are listed and left out.</li>
              </ul>
            </Card>
          </div>
        )}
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
            <p className="text-sm text-muted">
              Pick where each account in the file goes. The CSV has no starting balances: type an account's current balance and its starting balance is set so it
              ends at that amount. Left empty, new accounts start at 0.
            </p>
            {names.map((name) => (
              <div key={name} className="space-y-2">
                <label className="block">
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
                <label className="block">
                  <span className="sr-only">Current balance of {name}</span>
                  <input
                    className={inputClass}
                    inputMode="decimal"
                    placeholder="Current balance (optional)"
                    value={balances[name] ?? ''}
                    aria-invalid={targets.invalid.includes(name)}
                    onChange={(e) => setBalances({ ...balances, [name]: e.target.value })}
                  />
                </label>
                {targets.invalid.includes(name) && <p className="text-sm font-medium text-loss">This balance is not a number.</p>}
              </div>
            ))}
          </Card>
        )}

        {plan && !done && (
          <Card className="space-y-3">
            <p className="text-sm">
              Adds <b>{n(plan.transactions.length)}</b> movements, {n(plan.accounts.length)} new accounts and {n(plan.categories.length)} new categories
              {plan.categories.length > 0 && <span className="text-muted"> ({plan.categories.map((c) => c.name).join(', ')})</span>}.
              {plan.skipped > 0 && <> {n(plan.skipped)} are already here and will be skipped.</>}
              {balancesSet > 0 && <> Sets the starting balance of {n(balancesSet)} accounts.</>}
            </p>
            <Button
              variant="gain"
              className="w-full"
              disabled={busy || targets.invalid.length > 0 || (plan.transactions.length === 0 && balancesSet === 0)}
              onClick={run}
            >
              {busy && <Loader2 className="size-5 animate-spin" />}{' '}
              {plan.transactions.length > 0 ? `Import ${n(plan.transactions.length)} movements` : 'Set starting balances'}
            </Button>
          </Card>
        )}

        {done && (
          <Card className="space-y-2 bg-gain-soft">
            <output className="block font-semibold">{done}</output>
            <p className="text-sm">
              Check each balance. If one differs, pick the file again and type its current balance (rows already here are skipped), or set its starting balance in{' '}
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
