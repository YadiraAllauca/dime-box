import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { db } from '@/db/db'
import { useTransactions } from '@/db/hooks'
import { saveAccount } from '@/db/repo'
import { needsBalanceCheck, startingBalanceFor } from '@/domain/accounts'
import { cardStatus, cycleDays } from '@/domain/cards'
import { accountBalance } from '@/domain/ledger'
import { parseAmount } from '@/domain/money'
import type { Account, Minor } from '@/domain/types'
import { TransactionList, TypeChips, type TypeFilter } from '@/features/transactions/TransactionList'
import { AmountField, FormActions, FormError } from '@/ui/form'
import { BigAmount, Button, Screen } from '@/ui/primitives'
import { ACCOUNT_KINDS } from './accountKinds'
import { CardSummary, CycleView, PayCardForm } from './CardSections'

/** `/accounts/:id`: balance and every movement on the account. */
export function AccountDetailPage() {
  const { id = '' } = useParams()
  const account = useLiveQuery(() => db.accounts.get(id), [id], null)
  const txs = useTransactions()
  const [filter, setFilter] = useState<TypeFilter>('all')
  const [now] = useState(() => Date.now())
  // `?pay=1` (Home due row, reminder tap) opens the payment form straight away.
  const [params, setParams] = useSearchParams()
  const paying = params.has('pay')
  const setPaying = (on: boolean) => setParams(on ? { pay: '1' } : {}, { replace: true })
  const mine = useMemo(() => txs.filter((t) => t.accountId === id || t.toAccountId === id), [txs, id])
  const shown = useMemo(() => (filter === 'all' ? mine : mine.filter((t) => t.type === filter)), [mine, filter])

  if (account === null) return null
  if (!account) return <Screen back title="Account"><p className="text-muted">This account was deleted.</p></Screen>
  const card = cardStatus(account, txs, now)
  const days = cycleDays(account)
  const balance = accountBalance(account, txs)

  return (
    <Screen
      back
      title={account.name}
      action={
        <Link to={`/accounts/${id}/edit`} className="rounded-full bg-surface px-4 py-2 text-sm font-semibold">
          Edit
        </Link>
      }
    >
      {card && days ? (
        <>
          <CardSummary account={account} status={card} onPay={paying ? undefined : () => setPaying(true)} />
          {/* Keyed on the amount: opened from a link, the form mounts before the transactions load. */}
          {paying && <PayCardForm key={card.due || card.owed} account={account} suggested={card.due || card.owed} onDone={() => setPaying(false)} />}
          <CycleView account={account} days={days} current={card.current} txs={txs} />
          <h2 className="mt-6 text-lg font-semibold">Movements</h2>
        </>
      ) : (
        <section className="rounded-card bg-gain-soft p-5">
          <p className="text-sm text-ink/70">
            {ACCOUNT_KINDS.find((k) => k.value === account.kind)?.label}
            {account.mask ? ` •••• ${account.mask}` : ''}
            {account.archived ? ' · archived' : ''}
          </p>
          <BigAmount minor={balance} currency={account.currency} className="block text-[36px] leading-tight" muted="text-ink/45" />
          <p className="text-sm text-ink/70">{mine.length.toLocaleString()} movements</p>
        </section>
      )}
      {needsBalanceCheck(account, balance) && <CheckBalance account={account} balance={balance} />}
      <div className="mt-4">
        <TypeChips value={filter} onChange={setFilter} />
      </div>
      <TransactionList txs={shown} empty="No movements of this type on this account." />
    </Screen>
  )
}

/** Shown when cash, a bank or a wallet is below zero: explain it, and let the user enter the real balance. */
function CheckBalance({ account, balance }: { account: Account; balance: Minor }) {
  const [open, setOpen] = useState(false)
  const [real, setReal] = useState('')
  const [error, setError] = useState<string>()

  async function submit() {
    const amount = parseAmount(real)
    if (amount === null) return setError('Balance is not a number.')
    if (amount < 0) return setError("This kind of account can't be below zero.")
    try {
      await saveAccount({ ...account, initialBalance: startingBalanceFor(account, balance, amount) })
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }

  return (
    <section aria-label="Check balance" className="mt-3 space-y-3 rounded-card border border-loss/30 bg-surface p-5">
      <h2 className="font-semibold text-loss">Check balance</h2>
      <p className="text-sm text-muted">
        This account can't really be below zero. An income or a transfer in may be missing, or it started with more. Add what is missing, or set the balance it has now.
      </p>
      {open ? (
        <>
          <AmountField label="Balance now" value={real} onChange={setReal} currency={account.currency} />
          <p className="-mt-1 text-xs text-muted">Its starting balance changes to match. No transaction is added.</p>
          <FormError message={error} />
          <FormActions onCancel={() => setOpen(false)} submitLabel="Set balance" onSubmit={submit} ready={real.trim() !== ''} />
        </>
      ) : (
        <Button variant="ghost" className="w-full" onClick={() => setOpen(true)}>
          Set balance
        </Button>
      )}
    </section>
  )
}
