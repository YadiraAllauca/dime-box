import { clsx } from 'clsx'
import { ChartColumn, House, PiggyBank, WalletCards } from 'lucide-react'
import { useEffect } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { runRecurring } from '@/db/repo'
import { useBudgetAlerts } from '@/features/budgets/alerts'
import { BudgetAlertBanner } from '@/features/budgets/BudgetAlertBanner'
import { useBudgetProgress } from '@/features/budgets/useBudgetProgress'
import { UpdatePrompt } from './UpdatePrompt'

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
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
  // No backend: recurring transactions are created when the app is opened or comes back to the front.
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') void runRecurring().catch(() => {})
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [])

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
          <ul className="flex justify-around">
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
