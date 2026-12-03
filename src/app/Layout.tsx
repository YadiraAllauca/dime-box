import { clsx } from 'clsx'
import { ChartColumn, House, PiggyBank, ReceiptText, WalletCards } from 'lucide-react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { useBudgetAlerts } from '@/features/budgets/alerts'
import { BudgetAlertBanner } from '@/features/budgets/BudgetAlertBanner'
import { useBudgetProgress } from '@/features/budgets/useBudgetProgress'
import { UpdatePrompt } from './UpdatePrompt'

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/transactions', label: 'Transactions', icon: ReceiptText },
  { to: '/budgets', label: 'Budgets', icon: PiggyBank },
  { to: '/reports', label: 'Reports', icon: ChartColumn },
  { to: '/accounts', label: 'Wallet', icon: WalletCards },
]

/** Focused flows hide the tab bar so their primary button is never covered. */
const FOCUSED = [/^\/new$/, /^\/transactions\/[^/]+$/, /^\/accounts\/(new|[^/]+\/edit)$/, /^\/voice$/, /^\/screenshot(\/[^/]+)?$/, /^\/photo$/]

export function Layout() {
  const { pathname } = useLocation()
  const focused = FOCUSED.some((r) => r.test(pathname))
  const { alerts, dismiss } = useBudgetAlerts()
  const overCount = useBudgetProgress().filter((p) => p.status === 'over').length

  return (
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col">
      <BudgetAlertBanner alerts={alerts} onDismiss={dismiss} />
      <main className={clsx('flex-1', !focused && 'pb-24')}>
        <Outlet />
      </main>
      {!focused && (
        <nav
          aria-label="Main"
          className="pb-safe fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] rounded-t-card bg-surface px-4 pt-3 shadow-[0_-1px_0_var(--color-line)]"
        >
          <ul className="flex justify-between">
            {TABS.map(({ to, label, icon: Icon, end }) => {
              const badge = to === '/budgets' && overCount > 0 ? overCount : 0
              return (
                <li key={to}>
                  <NavLink
                    to={to}
                    end={end}
                    aria-label={badge ? `${label}, ${badge} over budget` : label}
                    className={({ isActive }) =>
                      clsx('relative grid size-12 place-items-center rounded-full transition-colors', isActive ? 'bg-ink text-white' : 'text-muted')
                    }
                  >
                    <Icon className="size-6" strokeWidth={2.25} />
                    {badge > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 grid min-w-5 place-items-center rounded-full bg-loss px-1 text-[11px] font-bold text-white ring-2 ring-surface">
                        {badge}
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>
      )}
      <UpdatePrompt />
    </div>
  )
}
