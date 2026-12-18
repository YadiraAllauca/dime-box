import { ArrowUpRight, ChevronRight, Eye, EyeOff, PiggyBank, Plus, Wallet } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useBalances } from '@/db/hooks'
import { setSetting, useSettings } from '@/db/settings'
import { needsBalanceCheck, walletSplit } from '@/domain/accounts'
import type { Account, AccountKind } from '@/domain/types'
import { formatMoney } from '@/domain/money'
import { CATEGORY_COLORS } from '@/ui/categoryColors'
import { Gauge } from '@/ui/Gauge'
import { BigAmount, Empty, IconTile, Screen } from '@/ui/primitives'
import { useDebts } from '@/features/debts/useDebts'
import { ACCOUNT_KINDS } from './accountKinds'

/** Tile colour per kind of account, so the same kind looks the same everywhere in the wallet. */
const KIND_FILL: Record<AccountKind, string> = {
  cash: CATEGORY_COLORS.mint,
  bank: CATEGORY_COLORS.green,
  wallet: CATEGORY_COLORS.blue,
  other: CATEGORY_COLORS.sand,
  savings: CATEGORY_COLORS.gold,
  card: CATEGORY_COLORS.lilac,
  loan: CATEGORY_COLORS.blue,
}

/** Shown in place of an amount while balances are hidden. */
const MASK = '••••'

/**
 * The wallet by purpose: everything the user has on top (what they owe is never taken off it,
 * so a large debt doesn't turn the headline negative), three gauges measured against
 * everything they have (to spend, saved, owed), then one list per purpose with its subtotal.
 */
export function AccountsPage() {
  const { baseCurrency, hideBalances: hidden } = useSettings()
  const { accounts: allAccounts, byAccount } = useBalances()
  // The internal "Lent" account is shown as its own row that opens Loans, not as an account.
  const accounts = allAccounts.filter((a) => a.kind !== 'loan')
  const cards = accounts.filter((a) => a.kind === 'card')
  const saved = accounts.filter((a) => a.kind === 'savings')
  const spendable = accounts.filter((a) => a.kind !== 'card' && a.kind !== 'savings')
  const openDebts = (useDebts() ?? []).filter((r) => !r.debt.paidOffAt)
  const debts = openDebts.reduce((s, r) => s + r.status.owed, 0)
  const w = walletSplit(allAccounts, byAccount, debts)
  const share = (v: number) => (w.have > 0 ? Math.max(0, v) / w.have : 0)
  // The eye is the same switch as on Home: amounts become dots and the breakdown card goes away.
  const money = (v: number) => (hidden ? MASK : formatMoney(v, baseCurrency))
  const sum = (list: Account[]) => list.reduce((s, a) => s + (byAccount.get(a.id) ?? 0), 0)

  return (
    <Screen
      title="Wallet"
      action={
        <Link to="/accounts/new" aria-label="Add account" className="grid size-11 place-items-center rounded-full bg-ink text-white">
          <Plus className="size-5" />
        </Link>
      }
    >
      <div className="rounded-card bg-gain-soft p-6">
        <div className="flex items-center gap-1">
          <p className="text-sm text-ink/70">You have</p>
          <button type="button" onClick={() => void setSetting('hideBalances', !hidden)} aria-pressed={hidden} aria-label="Hide balances" className="-my-2 grid size-9 place-items-center rounded-full text-ink/70">
            {hidden ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
        {hidden ? (
          <span className="block text-[44px] leading-tight font-bold tracking-tight">{MASK}</span>
        ) : (
          <BigAmount minor={w.have} currency={baseCurrency} className="block text-[44px] leading-tight" muted="text-ink/45" />
        )}
      </div>

      {!hidden && (
      <div className="mt-2.5 grid grid-cols-3 gap-1 rounded-card bg-surface px-2 py-4">
        <Gauge label="To spend" amount={money(w.toSpend)} share={share(w.toSpend)} color="var(--color-gain)" Icon={Wallet} />
        <Gauge label="Saved" amount={money(w.saved)} share={share(w.saved)} color="var(--color-ink)" Icon={PiggyBank} />
        <Gauge label="You owe" amount={money(w.owed)} share={w.owed > 0 && w.have <= 0 ? 1 : share(w.owed)} color="var(--color-loss)" Icon={ArrowUpRight} loss={w.owed > 0} />
      </div>
      )}

      {accounts.length === 0 && (
        <div className="mt-3 rounded-card bg-surface p-4">
          <Empty title="No accounts">Add your cash, bank or card.</Empty>
        </div>
      )}

      {spendable.length > 0 && (
        <Group title="To spend" subtotal={money(sum(spendable))}>
          {spendable.map((a) => (
            <AccountRow key={a.id} account={a} balance={byAccount.get(a.id) ?? 0} hidden={hidden} />
          ))}
        </Group>
      )}

      {saved.length > 0 && (
        <Group title="Saved" subtotal={money(w.saved)}>
          {saved.map((a) => (
            <AccountRow key={a.id} account={a} balance={byAccount.get(a.id) ?? 0} hidden={hidden} />
          ))}
        </Group>
      )}

      <Group title="You owe" subtotal={money(w.owed > 0 ? -w.owed : 0)} loss={w.owed > 0 && !hidden}>
        {cards.map((a) => (
          <AccountRow key={a.id} account={a} balance={byAccount.get(a.id) ?? 0} hidden={hidden} />
        ))}
        <Row to="/debts" icon="credit-card" fill={CATEGORY_COLORS.pink} name="Debts" sub={openDebts.length > 0 ? `${openDebts.length} open` : 'None'} amount={money(debts > 0 ? -debts : 0)} loss={debts > 0 && !hidden} chevron />
      </Group>

      <Group title="Lent" subtotal={money(w.lent)}>
        <Row to="/loans" icon="trending-up" fill={CATEGORY_COLORS.blue} name="Loans" sub="To get back" amount={money(w.lent)} chevron />
      </Group>
    </Screen>
  )
}

function Group({ title, subtotal, loss, children }: { title: string; subtotal: string; loss?: boolean; children: ReactNode }) {
  return (
    <section aria-label={title} className="mt-6">
      <div className="flex items-baseline justify-between px-1">
        <h2 className="text-xl font-semibold">{title}</h2>
        <span className={`font-bold tabular-nums ${loss ? 'text-loss' : ''}`}>{subtotal}</span>
      </div>
      <div className="mt-2.5 rounded-card bg-surface px-4">{children}</div>
    </section>
  )
}

function AccountRow({ account: a, balance, hidden }: { account: Account; balance: number; hidden: boolean }) {
  const kind = ACCOUNT_KINDS.find((k) => k.value === a.kind)
  const check = needsBalanceCheck(a, balance)
  return (
    <Row
      to={`/accounts/${a.id}`}
      icon={kind?.icon}
      fill={KIND_FILL[a.kind]}
      name={a.name}
      sub={`${kind?.label ?? ''}${a.mask ? ` •••• ${a.mask}` : ''}`}
      amount={hidden ? MASK : formatMoney(balance, a.currency)}
      loss={!hidden && (check || (a.kind === 'card' && balance < 0))}
      badge={check ? 'Check balance' : undefined}
    />
  )
}

function Row({ to, icon, fill, name, sub, amount, loss, badge, chevron }: { to: string; icon: string | undefined; fill: string; name: string; sub: string; amount: string; loss?: boolean; badge?: string | undefined; chevron?: boolean }) {
  return (
    <Link to={to} className="flex items-center gap-4 border-b border-line py-4 last:border-b-0">
      <IconTile icon={icon} fill={fill} />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[17px] font-medium">{name}</span>
        <span className="block text-sm text-muted">{sub}</span>
        {badge && <span className="mt-1 inline-block rounded-full bg-loss/10 px-2.5 py-0.5 text-xs font-semibold text-loss">{badge}</span>}
      </span>
      <span className={`font-bold tabular-nums ${loss ? 'text-loss' : ''}`}>{amount}</span>
      {chevron && <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />}
    </Link>
  )
}
