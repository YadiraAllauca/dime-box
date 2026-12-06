import { useCallback, useEffect, useMemo, useState } from 'react'
import { inputClass } from '@/ui/primitives'
import {
  drainNotifications,
  getCaptureStatus,
  listInstalledApps,
  notificationCaptureAvailable,
  openBatterySettings,
  openNotificationAccess,
  setAllowedPackages,
  setCapturePaused,
  type CaptureStatus,
  type InstalledApp,
} from './native'

const heading = 'mb-2 px-1 text-xs font-bold tracking-[0.12em] text-muted uppercase'
const row = 'flex min-h-14 w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left font-medium last:border-b-0'
const pill = 'shrink-0 rounded-full bg-chip px-3 py-1.5 text-sm font-semibold'

/** Settings → Notification capture: system access, which apps are read, pause. Android app only. */
export function NotificationCaptureSettings() {
  const available = notificationCaptureAvailable()
  const [status, setStatus] = useState<CaptureStatus>()
  const [apps, setApps] = useState<InstalledApp[]>()
  const [picking, setPicking] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string>()

  const refresh = useCallback(async () => {
    try {
      setStatus(await getCaptureStatus())
      setError(undefined)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [])

  // Access is granted on a system screen: read the status again when the app comes back.
  useEffect(() => {
    if (!available) return
    const onVisible = () => {
      if (document.visibilityState === 'visible') void refresh()
    }
    onVisible()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [available, refresh])

  useEffect(() => {
    if (!picking || apps) return
    listInstalledApps().then(setApps, (e: unknown) => setError(e instanceof Error ? e.message : String(e)))
  }, [picking, apps])

  const allowed = useMemo(() => new Set(status?.allowedPackages), [status])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const list = (apps ?? []).filter((a) => !q || a.label.toLowerCase().includes(q) || a.packageName.toLowerCase().includes(q))
    // Chosen apps first, so the current selection is visible without searching.
    return list.sort((a, b) => Number(allowed.has(b.packageName)) - Number(allowed.has(a.packageName)))
  }, [apps, query, allowed])

  async function toggle(packageName: string, on: boolean) {
    const next = new Set(allowed)
    if (on) next.add(packageName)
    else next.delete(packageName)
    await setAllowedPackages([...next])
    await refresh()
  }

  async function pause(paused: boolean) {
    await setCapturePaused(paused)
    await refresh()
    if (!paused) void drainNotifications().catch(() => {})
  }

  if (!available) {
    return (
      <section aria-label="Notification capture">
        <h2 className={heading}>Notification capture</h2>
        <p className="rounded-card bg-surface p-4 text-sm text-muted">
          Reading your bank's payment notifications needs the Dime Box Android app. In the browser, share a message or a screenshot to Dime Box instead.
        </p>
      </section>
    )
  }

  const count = allowed.size
  return (
    <section aria-label="Notification capture">
      <h2 className={heading}>Notification capture</h2>
      <div className="rounded-card bg-surface">
        <div className={row}>
          <span className="min-w-0 flex-1">
            Notification access
            <span className="block text-xs font-normal text-muted">
              {!status ? 'Checking…' : !status.granted ? 'Not allowed yet' : status.connected ? 'Allowed and listening' : 'Allowed, but the listener is not running'}
            </span>
          </span>
          <button type="button" className={pill} onClick={() => void openNotificationAccess()}>
            {status?.granted ? 'Manage' : 'Allow notification access'}
          </button>
        </div>
        <div className={row}>
          <span className="min-w-0 flex-1">
            Apps to read
            <span className="block text-xs font-normal text-muted">
              {count === 0 ? 'None chosen: nothing is captured' : `${count} ${count === 1 ? 'app' : 'apps'}. Everything else is ignored on the phone.`}
            </span>
          </span>
          <button type="button" className={pill} aria-expanded={picking} onClick={() => setPicking((v) => !v)}>
            {picking ? 'Done' : 'Choose'}
          </button>
        </div>
        {picking && (
          <div className="border-b border-line px-4 py-3">
            <input aria-label="Search apps" className={inputClass} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search apps" />
            {!apps ? (
              <p className="mt-3 text-sm text-muted">Loading apps…</p>
            ) : (
              <ul className="mt-2 max-h-72 overflow-y-auto">
                {shown.map((app) => (
                  <li key={app.packageName} className="flex min-h-12 items-center gap-3 py-1.5">
                    <input
                      id={`capture-app-${app.packageName}`}
                      type="checkbox"
                      className="size-5 shrink-0 accent-ink"
                      checked={allowed.has(app.packageName)}
                      onChange={(e) => void toggle(app.packageName, e.target.checked)}
                    />
                    <label htmlFor={`capture-app-${app.packageName}`} className="min-w-0 flex-1 truncate font-medium">
                      {app.label}
                      <span className="block truncate text-xs font-normal text-muted">{app.packageName}</span>
                    </label>
                  </li>
                ))}
                {shown.length === 0 && <li className="py-3 text-sm text-muted">No apps match.</li>}
              </ul>
            )}
          </div>
        )}
        <label className={row}>
          <span className="min-w-0 flex-1">
            Pause capture
            <span className="block text-xs font-normal text-muted">Keeps your chosen apps, reads nothing.</span>
          </span>
          <input type="checkbox" className="size-5 accent-ink" checked={status?.paused ?? false} onChange={(e) => void pause(e.target.checked)} />
        </label>
        {status && !status.batteryUnrestricted && (
          <div className={row}>
            <span className="min-w-0 flex-1">
              Battery optimization
              <span className="block text-xs font-normal text-muted">Your phone may stop the listener to save battery. Set Dime Box to "Don't optimize".</span>
            </span>
            <button type="button" className={pill} onClick={() => void openBatterySettings()}>
              Open
            </button>
          </div>
        )}
      </div>
      {error && <p className="mt-2 px-1 text-sm text-loss">{error}</p>}
      <p className="mt-2 px-1 text-sm text-muted">
        Notifications are read on this phone. One-time codes and messages without an amount are dropped before anything is stored; the rest goes through the same rules as other captures.
      </p>
    </section>
  )
}
