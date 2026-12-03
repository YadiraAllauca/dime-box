import { Capacitor } from '@capacitor/core'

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
