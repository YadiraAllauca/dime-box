import { format } from 'date-fns'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useAccounts, useCategoryMap } from '@/db/hooks'
import { payCard } from '@/db/repo'
import { availableCredit, cycleSpending, dueText, nextCycle, previousCycle, type CardStatus, type CycleDays } from '@/domain/cards'
import { amountInput, formatMoney, parseAmount } from '@/domain/money'
import type { Account, Transaction } from '@/domain/types'
import { categoryFill } from '@/ui/categoryColors'
import { DateField } from '@/ui/DateField'
import { fromDateInput, toDateInput } from '@/ui/dateInput'
import { AmountField, FormActions, FormCard, FormError } from '@/ui/form'
import { BigAmount, Button, Field, IconButton, IconTile, inputClass } from '@/ui/primitives'

/** Top of a card's detail: what is owed, what is due and when, credit left, and Pay. */
export function CardSummary({ account, status, onPay }: { account: Account; status: CardStatus; onPay: (() => void) | undefined }) {
  const credit = availableCredit(account, status.owed)
  const overdue = status.due > 0 && status.daysLeft < 0
  return (
    <section className="rounded-card bg-accent-soft p-5" aria-label="Card">
      <p className="text-sm text-ink/70">
        Owed{account.mask ? ` · •••• ${account.mask}` : ''}
        {account.archived ? ' · archived' : ''}
      </p>
      <BigAmount minor={status.owed} currency={account.currency} className="block text-[36px] leading-tight" muted="text-ink/45" />
      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-tile bg-surface/80 px-3.5 py-3">
          <p className="text-xs text-ink/60">{status.due > 0 ? 'Due' : 'Nothing due'}</p>
          <p className="text-lg leading-tight font-bold tabular-nums">{formatMoney(status.due, account.currency)}</p>
          <p className={overdue ? 'text-xs font-semibold text-loss' : 'text-xs text-ink/60'}>
            {status.due > 0 ? `${format(status.last.dueDate, 'EEE, d MMM')} · ${dueText(status.daysLeft)}` : `Next closing ${format(status.current.end, 'd MMM')}`}
          </p>
        </div>
        <div className="rounded-tile bg-surface/80 px-3.5 py-3">
          <p className="text-xs text-ink/60">{credit === undefined ? 'Since closing' : 'Available credit'}</p>
          <p className="text-lg leading-tight font-bold tabular-nums">{formatMoney(credit ?? Math.max(0, status.owed - status.due), account.currency)}</p>
          <p className="text-xs text-ink/60">{credit === undefined ? `Closes ${format(status.current.end, 'd MMM')}` : `of ${formatMoney(account.card?.creditLimit ?? 0, account.currency)}`}</p>
        </div>
      </div>
      {onPay && status.owed > 0 && (
        <Button variant="ink" className="mt-4 w-full" onClick={onPay}>
          Pay card
        </Button>
      )}
    </section>
  )
}

/** Pay a card: a transfer into it, starting with everything that is due. */
export function PayCardForm({ account, suggested, onDone }: { account: Account; suggested: number; onDone: () => void }) {
  const payers = useAccounts().filter((a) => a.id !== account.id && a.kind !== 'card')
  const [amount, setAmount] = useState(amountInput(suggested > 0 ? suggested : undefined))
  const [fromId, setFromId] = useState<string>()
  const [date, setDate] = useState(() => toDateInput(Date.now()))
  const [error, setError] = useState<string>()
  const linked = payers.find((a) => a.id === account.card?.payFromAccountId)?.id
  const from = fromId ?? linked ?? ''
  const value = parseAmount(amount) ?? 0

  async function submit() {
    setError(undefined)
    try {
      await payCard(account.id, { amount: value, accountId: from, date: fromDateInput(date, 'noon') })
      onDone()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <FormCard title={`Pay ${account.name}`} className="mt-4">
      <AmountField label="You pay" value={amount} onChange={setAmount} currency={account.currency} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="From">
          <select className={inputClass} value={from} onChange={(e) => setFromId(e.target.value)}>
            {!linked && <option value="">Pick an account</option>}
            {payers.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </Field>
        <Field label="On">
          <DateField value={date} onChange={(v) => v && setDate(v)} />
        </Field>
      </div>
      <p className="text-xs text-muted">Saved as a transfer, so it doesn't count as spending again.</p>
      <FormError message={error} />
      <FormActions onCancel={onDone} submitLabel="Pay" onSubmit={submit} ready={value > 0 && from !== ''} />
    </FormCard>
  )
}

/** What was bought on the card in one billing cycle, by category, with the cycle before for scale. */
export function CycleView({ account, days, current, txs }: { account: Account; days: CycleDays; current: CardStatus['current']; txs: readonly Transaction[] }) {
  const categories = useCategoryMap()
  const [cycle, setCycle] = useState(current)
  const spending = cycleSpending(account.id, cycle, txs)
  const before = cycleSpending(account.id, previousCycle(days, cycle), txs).total
  const diff = spending.total - before
  const max = spending.byCategory[0]?.[1] ?? 0
  const inProgress = cycle.end === current.end
  const money = (v: number) => formatMoney(v, account.currency)

  return (
    <section className="mt-6" aria-label="Cycle spending">
      <div className="flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-semibold">{inProgress ? 'This cycle' : 'Cycle'}</h2>
          <p className="text-sm text-muted">{format(cycle.start, 'd MMM')} – {format(cycle.end, 'd MMM yyyy')}</p>
        </div>
        <IconButton label="Previous cycle" onClick={() => setCycle((c) => previousCycle(days, c))}>
          <ChevronLeft className="size-5" />
        </IconButton>
        <IconButton label="Next cycle" disabled={inProgress} className="disabled:opacity-40" onClick={() => setCycle((c) => nextCycle(days, c))}>
          <ChevronRight className="size-5" />
        </IconButton>
      </div>
      <div className="mt-3 rounded-card bg-surface p-5">
        <p className="text-sm text-muted">Spent</p>
        <p className="text-[28px] leading-tight font-bold tabular-nums">{money(spending.total)}</p>
        <p className="text-sm text-muted">
          {diff === 0 ? 'Same as the cycle before' : `${money(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the cycle before (${money(before)})`}
        </p>
      </div>
      {spending.byCategory.length > 0 && (
        <ul className="mt-2.5 rounded-card bg-surface px-4">
          {spending.byCategory.map(([id, value]) => {
            const c = categories.get(id)
            return (
              <li key={id} className="flex items-center gap-3 border-b border-line py-3 last:border-b-0">
                <IconTile icon={c?.icon} fill={categoryFill(c)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{c?.name ?? 'No category'}</span>
                    <span className="font-bold tabular-nums">{money(value)}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-chip" aria-hidden>
                    <div className="h-full rounded-full bg-accent-ink" style={{ width: `${max ? Math.max(2, (value / max) * 100) : 0}%` }} />
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
