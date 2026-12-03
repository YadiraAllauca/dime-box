import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router'
import { db } from '@/db/db'
import { useTransactions } from '@/db/hooks'
import { accountBalance } from '@/domain/ledger'
import { TransactionList, TypeChips, type TypeFilter } from '@/features/transactions/TransactionList'
import { BigAmount, Screen } from '@/ui/primitives'
import { ACCOUNT_KINDS } from './accountKinds'

/** `/accounts/:id`: balance and every movement on the account. */
export function AccountDetailPage() {
  const { id = '' } = useParams()
  const account = useLiveQuery(() => db.accounts.get(id), [id], null)
  const txs = useTransactions()
  const [filter, setFilter] = useState<TypeFilter>('all')
  const mine = useMemo(() => txs.filter((t) => t.accountId === id || t.toAccountId === id), [txs, id])
  const shown = useMemo(() => (filter === 'all' ? mine : mine.filter((t) => t.type === filter)), [mine, filter])

  if (account === null) return null
  if (!account) return <Screen back title="Account"><p className="text-muted">This account was deleted.</p></Screen>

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
      <section className="rounded-card bg-gain-soft p-5">
        <p className="text-sm text-ink/70">
          {ACCOUNT_KINDS.find((k) => k.value === account.kind)?.label}
          {account.mask ? ` •••• ${account.mask}` : ''}
          {account.archived ? ' · archived' : ''}
        </p>
        <BigAmount minor={accountBalance(account, txs)} currency={account.currency} className="block text-[36px] leading-tight" muted="text-ink/45" />
        <p className="text-sm text-ink/70">{mine.length.toLocaleString()} movements</p>
      </section>
      <div className="mt-4">
        <TypeChips value={filter} onChange={setFilter} />
      </div>
      <TransactionList txs={shown} empty="No movements of this type on this account." />
    </Screen>
  )
}
