import { Plus } from 'lucide-react'
import { Link } from 'react-router'
import { useBalances } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { formatMoney } from '@/domain/money'
import { BigAmount, Empty, IconTile, Screen } from '@/ui/primitives'
import { ACCOUNT_KINDS } from './accountKinds'

export function AccountsPage() {
  const { baseCurrency } = useSettings()
  const { accounts, byAccount, total } = useBalances()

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
        </div>
        <Link
          to="/accounts/new"
          aria-label="Add account"
          className="absolute top-5 right-5 grid size-11 place-items-center rounded-full bg-ink text-white"
        >
          <Plus className="size-5" />
        </Link>
      </div>

      <div className="mt-6 flex items-center justify-between">
        <h2 className="text-xl font-semibold">Accounts</h2>
        <Link to="/accounts/new" className="rounded-full bg-gain-soft px-4 py-2 text-sm font-semibold">
          Add account
        </Link>
      </div>
      <div className="mt-3 rounded-card bg-surface px-4">
        {accounts.length === 0 && <div className="py-4"><Empty title="No accounts">Add your cash, bank or card.</Empty></div>}
        {accounts.map((a) => (
          <Link key={a.id} to={`/accounts/${a.id}`} className="flex items-center gap-4 border-b border-line py-4 last:border-b-0">
            <IconTile icon={ACCOUNT_KINDS.find((k) => k.value === a.kind)?.icon} tone="gain" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[17px] font-medium">{a.name}</span>
              <span className="block text-sm text-muted">
                {ACCOUNT_KINDS.find((k) => k.value === a.kind)?.label}
                {a.mask ? ` •••• ${a.mask}` : ''}
              </span>
            </span>
            <span className="font-bold tabular-nums">{formatMoney(byAccount.get(a.id) ?? 0, a.currency)}</span>
          </Link>
        ))}
      </div>

    </Screen>
  )
}
