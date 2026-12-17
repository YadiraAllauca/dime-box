import { ChevronRight, Plus } from 'lucide-react'
import { Link } from 'react-router'
import { useBalances } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { needsBalanceCheck } from '@/domain/accounts'
import type { Account } from '@/domain/types'
import { formatMoney } from '@/domain/money'
import { BigAmount, Empty, IconTile, Screen } from '@/ui/primitives'
import { useDebts } from '@/features/debts/useDebts'
import { ACCOUNT_KINDS } from './accountKinds'

export function AccountsPage() {
  const { baseCurrency } = useSettings()
  const { accounts: allAccounts, byAccount, total, available, savings, lent, hasSavings } = useBalances()
  // The internal "Lent" account is shown as its own row that opens Loans, not as an account.
  const accounts = allAccounts.filter((a) => a.kind !== 'loan')
  const spendable = accounts.filter((a) => a.kind !== 'savings')
  const saved = accounts.filter((a) => a.kind === 'savings')
  const openDebts = (useDebts() ?? []).filter((r) => !r.debt.paidOffAt)
  const owed = openDebts.reduce((s, r) => s + r.status.owed, 0)

  return (
    <Screen title="Wallet">
      <div className="relative">
        <div className="rounded-card bg-gain-soft p-6">
          <p className="text-2xl font-extrabold tracking-tight italic">Dime Box</p>
          <p className="mt-6 text-sm text-ink/70">
            {accounts.length} {accounts.length === 1 ? 'account' : 'accounts'}
          </p>
          <p className="mt-6 text-sm text-ink/70">Total balance</p>
          <BigAmount minor={total} currency={baseCurrency} className="text-[40px] leading-tight" muted="text-ink/45" />
          {hasSavings && (
            <div className="mt-4 flex gap-2">
              {[
                { label: 'Available', value: available, show: true },
                { label: 'Savings', value: savings, show: hasSavings },
              ]
                .filter((g) => g.show)
                .map((g) => (
                  <div key={g.label} className="min-w-0 flex-1 rounded-tile bg-surface/70 px-3 py-3">
                    <p className="text-xs text-ink/70">{g.label}</p>
                    <p className="truncate text-[15px] font-bold tabular-nums">{formatMoney(g.value, baseCurrency)}</p>
                  </div>
                ))}
            </div>
          )}
        </div>
        <Link
          to="/accounts/new"
          aria-label="Add account"
          className="absolute top-5 right-5 grid size-11 place-items-center rounded-full bg-ink text-white"
        >
          <Plus className="size-5" />
        </Link>
      </div>

      {/* Outside the balance: what others owe you, and what you owe. */}
      <div className="mt-3 grid grid-cols-2 gap-3">
        <Link to="/loans" className="rounded-card bg-surface p-4 focus-visible:outline-2 focus-visible:outline-ink">
          <span className="flex items-center justify-between">
            <IconTile icon="trending-up" tone="gain" />
            <ChevronRight className="size-5 text-muted" aria-hidden />
          </span>
          <span className="mt-3 block text-sm text-muted">Loans</span>
          <span className="block truncate text-lg font-bold tabular-nums">{formatMoney(lent, baseCurrency)}</span>
          <span className="block text-xs text-muted">Lent, to get back</span>
        </Link>
        <Link to="/debts" className="rounded-card bg-surface p-4 focus-visible:outline-2 focus-visible:outline-ink">
          <span className="flex items-center justify-between">
            <IconTile icon="credit-card" tone="accent" />
            <ChevronRight className="size-5 text-muted" aria-hidden />
          </span>
          <span className="mt-3 block text-sm text-muted">Debts</span>
          <span className={`block truncate text-lg font-bold tabular-nums ${owed > 0 ? 'text-loss' : ''}`}>{formatMoney(owed, baseCurrency)}</span>
          <span className="block text-xs text-muted">{openDebts.length > 0 ? 'You owe, not in balance' : 'You owe'}</span>
        </Link>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Accounts</h2>
        <Link to="/accounts/new" className="rounded-full bg-gain-soft px-4 py-2 text-sm font-semibold">
          Add account
        </Link>
      </div>
      {accounts.length === 0 ? (
        <div className="mt-3 rounded-card bg-surface p-4">
          <Empty title="No accounts">Add your cash, bank or card.</Empty>
        </div>
      ) : hasSavings ? (
        <>
          {spendable.length > 0 && (
            <AccountGroup title="Available" subtotal={formatMoney(available, baseCurrency)} accounts={spendable} byAccount={byAccount} />
          )}
          <AccountGroup title="Savings" subtotal={formatMoney(savings, baseCurrency)} accounts={saved} byAccount={byAccount} />
        </>
      ) : (
        <AccountList accounts={accounts} byAccount={byAccount} />
      )}

    </Screen>
  )
}

function AccountGroup({ title, subtotal, accounts, byAccount }: { title: string; subtotal: string; accounts: Account[]; byAccount: Map<string, number> }) {
  return (
    <section aria-label={title} className="mt-4">
      <div className="flex items-baseline justify-between px-1">
        <h3 className="text-sm font-semibold text-muted">{title}</h3>
        <span className="text-sm font-semibold tabular-nums text-muted">{subtotal}</span>
      </div>
      <AccountList accounts={accounts} byAccount={byAccount} />
    </section>
  )
}

function AccountList({ accounts, byAccount }: { accounts: Account[]; byAccount: Map<string, number> }) {
  return (
    <div className="mt-2 rounded-card bg-surface px-4">
      {accounts.map((a) => {
        const balance = byAccount.get(a.id) ?? 0
        const check = needsBalanceCheck(a, balance)
        return (
          <Link key={a.id} to={`/accounts/${a.id}`} className="flex items-center gap-4 border-b border-line py-4 last:border-b-0">
            <IconTile icon={ACCOUNT_KINDS.find((k) => k.value === a.kind)?.icon} tone="gain" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-medium">{a.name}</span>
              <span className="block text-sm text-muted">
                {ACCOUNT_KINDS.find((k) => k.value === a.kind)?.label}
                {a.mask ? ` •••• ${a.mask}` : ''}
              </span>
              {check && <span className="mt-1 inline-block rounded-full bg-loss/10 px-2.5 py-0.5 text-xs font-semibold text-loss">Check balance</span>}
            </span>
            <span className={`font-bold tabular-nums ${check ? 'text-loss' : ''}`}>{formatMoney(balance, a.currency)}</span>
          </Link>
        )
      })}
    </div>
  )
}
