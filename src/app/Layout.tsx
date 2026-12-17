import { clsx } from 'clsx'
import { ChartColumn, House, PiggyBank, Plus, WalletCards } from 'lucide-react'
import { Fragment, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { runRecurring } from '@/db/repo'
import { useCardReminders } from '@/features/accounts/useCardReminders'
import { onNotificationOpened } from '@/ui/notify'
import { useBudgetAlerts } from '@/features/budgets/alerts'
import { BudgetAlertBanner } from '@/features/budgets/BudgetAlertBanner'
import { syncEmails } from '@/features/capture/email'
import { drainNotifications, onNotificationCaptured } from '@/features/capture/native'
import { useBudgetProgress } from '@/features/budgets/useBudgetProgress'
import { QuickAddSheet } from '@/features/home/QuickAddSheet'
import { VoiceOrb } from '@/features/voice/VoiceOrb'
import { UpdatePrompt } from './UpdatePrompt'

const TABS = [
  { to: '/', label: 'Home', icon: House, end: true },
  { to: '/budgets', label: 'Plan', icon: PiggyBank },
  { to: '/reports', label: 'Reports', icon: ChartColumn },
  { to: '/accounts', label: 'Wallet', icon: WalletCards },
]

/** Focused flows hide the tab bar so their primary button is never covered. */
const FOCUSED = [/^\/new$/, /^\/transactions\/[^/]+$/, /^\/accounts\/(new|[^/]+\/edit)$/, /^\/screenshot(\/[^/]+)?$/, /^\/photo$/]

export function Layout() {
  const { pathname } = useLocation()
  const focused = FOCUSED.some((r) => r.test(pathname))
  const { alerts, dismiss } = useBudgetAlerts()
  // The quick add sheet belongs to the page it was opened on: picking an option navigates away and closes it.
  const [addingAt, setAddingAt] = useState<string>()
  // Voice entry floats over the page it was started on, and closes when that page is left (Edit, Open inbox).
  // The "Voice entry" app shortcut launches the app at /voice, which redirects to Home: start there with the mic open.
  const [voiceAt, setVoiceAt] = useState<string | undefined>(() => (pathname === '/voice' ? '/' : undefined))
  // No backend: recurring transactions are created when the app is opened or comes back to the front.
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'visible') void runRecurring().catch(() => {})
    }
    run()
    document.addEventListener('visibilitychange', run)
    return () => document.removeEventListener('visibilitychange', run)
  }, [])
  // Bank e-mails, when a mailbox is connected. Failures show in Settings → Bank e-mails.
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState === 'visible') void syncEmails().catch(() => {})
    }
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])
  // Android app: bring in the bank notifications queued while the app was closed, and new ones as they arrive.
  useEffect(() => {
    const drain = () => {
      if (document.visibilityState === 'visible') void drainNotifications().catch(() => {})
    }
    drain()
    document.addEventListener('visibilitychange', drain)
    const stop = onNotificationCaptured(drain)
    return () => {
      document.removeEventListener('visibilitychange', drain)
      stop()
    }
  }, [])

  // Android app: keep card reminders scheduled, and open the card when one is tapped.
  useCardReminders()
  const navigate = useNavigate()
  useEffect(() => onNotificationOpened((path) => void navigate(path)), [navigate])

  const overCount = useBudgetProgress().filter((p) => p.status === 'over').length

  return (
    // Android draws the app under the status bar (edge to edge): keep content clear of it.
    <div className="mx-auto flex min-h-dvh max-w-[480px] flex-col pt-[env(safe-area-inset-top)]">
      <BudgetAlertBanner alerts={alerts} onDismiss={dismiss} />
      <main className={clsx('flex-1', !focused && 'pb-28')}>
        <Outlet />
      </main>
      {!focused && (
        <nav
          aria-label="Main"
          // Docked to the bottom edge: the bar's own surface fills the home-indicator inset.
          className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-[480px] border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgb(29_28_34/0.06)]"
        >
          <ul className="flex items-center justify-around px-4 py-2">
            {TABS.map(({ to, label, icon: Icon, end }, i) => {
              const badge = to === '/budgets' && overCount > 0 ? overCount : 0
              return (
                <Fragment key={to}>
                {i === TABS.length / 2 && (
                  <li>
                    <button
                      type="button"
                      onClick={() => setAddingAt(pathname)}
                      aria-label="Add transaction"
                      aria-haspopup="dialog"
                      // Raised out of the bar: the one action on it, so it must not read as a fifth tab.
                      className="-mt-6 grid size-14 place-items-center rounded-full bg-accent text-ink shadow-[0_6px_16px_rgb(29_28_34/0.16)] ring-4 ring-surface transition-transform duration-150 active:scale-90 active:shadow-[0_2px_6px_rgb(29_28_34/0.14)]"
                    >
                      <Plus className="size-7" strokeWidth={2.75} />
                    </button>
                  </li>
                )}
                <li>
                  <NavLink
                    to={to}
                    end={end}
                    aria-label={badge ? `${label}, ${badge} over budget` : label}
                    className={({ isActive }) =>
                      clsx('relative grid size-12 place-items-center rounded-full transition-colors', isActive ? 'bg-chip text-ink' : 'text-muted')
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
                </Fragment>
              )
            })}
          </ul>
        </nav>
      )}
      <QuickAddSheet
        open={addingAt === pathname}
        onClose={() => setAddingAt(undefined)}
        onVoice={() => {
          setAddingAt(undefined)
          setVoiceAt(pathname)
        }}
      />
      {voiceAt === pathname && <VoiceOrb onClose={() => setVoiceAt(undefined)} />}
      <UpdatePrompt />
    </div>
  )
}
