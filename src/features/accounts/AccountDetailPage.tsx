import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { db } from '@/db/db'
import { useTransactions } from '@/db/hooks'
import { cardStatus, cycleDays } from '@/domain/cards'
import { accountBalance } from '@/domain/ledger'
import { TransactionList, TypeChips, type TypeFilter } from '@/features/transactions/TransactionList'
import { BigAmount, Screen } from '@/ui/primitives'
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
          <BigAmount minor={accountBalance(account, txs)} currency={account.currency} className="block text-[36px] leading-tight" muted="text-ink/45" />
          <p className="text-sm text-ink/70">{mine.length.toLocaleString()} movements</p>
        </section>
      )}
      <div className="mt-4">
        <TypeChips value={filter} onChange={setFilter} />
      </div>
      <TransactionList txs={shown} empty="No movements of this type on this account." />
    </Screen>
  )
}
