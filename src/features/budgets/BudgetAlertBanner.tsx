import { clsx } from 'clsx'
import { CircleAlert, TriangleAlert, X } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import type { AlertMessage } from './alerts'

/** Top banner for the oldest pending budget alert. Auto-hides after 8 s. */
export function BudgetAlertBanner({ alerts, onDismiss }: { alerts: AlertMessage[]; onDismiss: (key: string) => void }) {
  const current = alerts[0]
  useEffect(() => {
    if (!current) return
    const t = setTimeout(() => onDismiss(current.key), 8_000)
    return () => clearTimeout(t)
  }, [current, onDismiss])

  if (!current) return null
  const over = current.level === 'over'
  const Icon = over ? CircleAlert : TriangleAlert
  return (
    <div role="alert" className="fixed inset-x-3 top-3 z-40 mx-auto flex max-w-[456px] items-start gap-3 rounded-tile bg-surface p-3 shadow-[0_8px_30px_rgba(40,20,60,0.14)]">
      <span className={clsx('grid size-10 shrink-0 place-items-center rounded-full', over ? 'bg-loss text-white' : 'bg-accent text-ink')}>
        <Icon className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{current.title}</p>
        <p className="text-sm text-muted">{current.body}</p>
        <Link to="/budgets" onClick={() => onDismiss(current.key)} className="mt-1 inline-block text-sm font-semibold text-accent-ink">
          View budgets{alerts.length > 1 ? ` (${alerts.length} alerts)` : ''}
        </Link>
      </div>
      <button type="button" aria-label="Dismiss alert" onClick={() => onDismiss(current.key)} className="p-1 text-muted">
        <X className="size-5" />
      </button>
    </div>
  )
}
