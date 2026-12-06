import { Capacitor } from '@capacitor/core'
import { z } from 'zod'

export interface PhoneNotification {
  title: string
  body: string
}

/** Ask for permission to show notifications. Returns whether it was granted. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (Capacitor.isNativePlatform()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    return (await LocalNotifications.requestPermissions()).display === 'granted'
  }
  if (!('Notification' in window)) return false
  return (await Notification.requestPermission()) === 'granted'
}

/**
 * Show notifications now. Android app: Capacitor LocalNotifications.
 * PWA: the service worker (Android Chrome doesn't allow `new Notification()`).
 */
export async function showPhoneNotifications(items: readonly PhoneNotification[]): Promise<void> {
  if (items.length === 0) return
  if (Capacitor.isNativePlatform()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    if ((await LocalNotifications.checkPermissions()).display !== 'granted') return
    await LocalNotifications.schedule({
      notifications: items.map((n) => ({ id: Math.floor(Math.random() * 2 ** 31), title: n.title, body: n.body })),
    })
    return
  }
  if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return
  const reg = await navigator.serviceWorker.ready
  await Promise.all(items.map((n) => reg.showNotification(n.title, { body: n.body, icon: '/icons/icon-192.png', tag: n.title })))
}

/** A notification to show at a future time. `key` identifies it; `path` is the screen it opens. */
export interface ScheduledNotification extends PhoneNotification {
  key: string
  at: number
  path?: string
}

const extraSchema = z.object({ group: z.string(), path: z.string().startsWith('/').optional() })

/** Stable positive 31-bit id from a key (FNV-1a), as Android wants a number. */
export function notificationId(key: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
  return (h >>> 1) || 1
}

/**
 * Android app only: replace every pending notification of `group` with `items`.
 * The PWA can't schedule for later without a server, so this does nothing there.
 */
export async function syncScheduledNotifications(group: string, items: readonly ScheduledNotification[]): Promise<void> {
  if (!Capacitor.isNativePlatform()) return
  const { LocalNotifications } = await import('@capacitor/local-notifications')
  const stale = (await LocalNotifications.getPending()).notifications.filter((n) => extraSchema.safeParse(n.extra).data?.group === group)
  if (stale.length) await LocalNotifications.cancel({ notifications: stale.map((n) => ({ id: n.id })) })
  if (items.length === 0 || (await LocalNotifications.checkPermissions()).display !== 'granted') return
  await LocalNotifications.schedule({
    notifications: items.map((n) => ({
      id: notificationId(n.key),
      title: n.title,
      body: n.body,
      schedule: { at: new Date(n.at), allowWhileIdle: true },
      extra: { group, ...(n.path ? { path: n.path } : {}) },
    })),
  })
}

/** Android app only: call `open` with the path of a tapped notification. Returns how to stop listening. */
export function onNotificationOpened(open: (path: string) => void): () => void {
  if (!Capacitor.isNativePlatform()) return () => undefined
  let stopped = false
  let handle: { remove: () => Promise<void> } | undefined
  void import('@capacitor/local-notifications')
    .then(({ LocalNotifications }) =>
      LocalNotifications.addListener('localNotificationActionPerformed', (action) => {
        const path = extraSchema.safeParse(action.notification.extra).data?.path
        if (path) open(path)
      }),
    )
    .then((h) => {
      if (stopped) void h.remove()
      else handle = h
    })
    .catch(() => undefined)
  return () => {
    stopped = true
    void handle?.remove()
  }
}
