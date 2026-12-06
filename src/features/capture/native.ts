import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import { z } from 'zod'
import { IncomingCaptureSchema, ingest } from './pipeline'

/** What the Android plugin reports. See `android/.../notifications/NotificationCapturePlugin.java`. */
export const CaptureStatusSchema = z.object({
  /** Notification access is granted in system settings. */
  granted: z.boolean(),
  /** The system has the listener bound right now. */
  connected: z.boolean(),
  paused: z.boolean(),
  allowedPackages: z.array(z.string()),
  /** Dime Box is exempt from battery optimization, so the listener is less likely to be stopped. */
  batteryUnrestricted: z.boolean(),
  queued: z.number().int().nonnegative(),
})
export type CaptureStatus = z.infer<typeof CaptureStatusSchema>

export const InstalledAppsSchema = z.object({
  apps: z.array(z.object({ packageName: z.string().min(1), label: z.string() })),
})
export type InstalledApp = z.infer<typeof InstalledAppsSchema>['apps'][number]

/** Items are checked one by one, so a single bad one doesn't block the queue. */
const DrainSchema = z.object({ items: z.array(z.unknown()) })
const QueuedSchema = z.object({
  id: z.string().min(1),
  packageName: z.string().min(1),
  appLabel: z.string().optional(),
  text: z.string(),
  postedAt: z.number().int().positive(),
})

interface NotificationCapturePlugin {
  getStatus(): Promise<unknown>
  openSettings(): Promise<void>
  openBatterySettings(): Promise<void>
  listApps(): Promise<unknown>
  setAllowedPackages(options: { packages: string[] }): Promise<void>
  setPaused(options: { paused: boolean }): Promise<void>
  /** Queued notifications, oldest first. They stay queued until `ack`. */
  drain(): Promise<unknown>
  ack(options: { ids: string[] }): Promise<void>
  addListener(event: 'notificationCaptured', listener: () => void): Promise<PluginListenerHandle>
}

const plugin = registerPlugin<NotificationCapturePlugin>('NotificationCapture')

/** Reading other apps' notifications only exists in the Android app. */
export const notificationCaptureAvailable = (): boolean => Capacitor.getPlatform() === 'android'

export async function getCaptureStatus(): Promise<CaptureStatus> {
  return CaptureStatusSchema.parse(await plugin.getStatus())
}

export async function listInstalledApps(): Promise<InstalledApp[]> {
  const { apps } = InstalledAppsSchema.parse(await plugin.listApps())
  return apps.sort((a, b) => a.label.localeCompare(b.label))
}

export const openNotificationAccess = (): Promise<void> => plugin.openSettings()
export const openBatterySettings = (): Promise<void> => plugin.openBatterySettings()
export const setAllowedPackages = (packages: string[]): Promise<void> => plugin.setAllowedPackages({ packages })
export const setCapturePaused = (paused: boolean): Promise<void> => plugin.setPaused({ paused })

let draining: Promise<number> | undefined

/**
 * Move queued notifications into the capture inbox. Returns how many were added.
 * Each one is removed from the native queue only after it was stored (or found unusable).
 */
export function drainNotifications(): Promise<number> {
  if (!notificationCaptureAvailable()) return Promise.resolve(0)
  draining ??= drainOnce().finally(() => {
    draining = undefined
  })
  return draining
}

async function drainOnce(): Promise<number> {
  const { items } = DrainSchema.parse(await plugin.drain())
  let added = 0
  const done: string[] = []
  for (const raw of items) {
    const item = QueuedSchema.safeParse(raw)
    if (!item.success) continue
    const capture = IncomingCaptureSchema.safeParse({
      origin: 'notification',
      text: item.data.text,
      sourceApp: (item.data.appLabel || item.data.packageName).slice(0, 200),
      // Dates and the transfer window depend on when the bank notified, not on when the app was opened.
      receivedAt: item.data.postedAt,
    })
    if (capture.success) {
      await ingest(capture.data)
      added++
    }
    done.push(item.data.id)
  }
  // Unreadable items carry no id to acknowledge; the native queue is capped, so they age out.
  if (done.length > 0) await plugin.ack({ ids: done })
  return added
}

/** Call `listener` when a notification is queued while the app is open. Returns a function that stops it. */
export function onNotificationCaptured(listener: () => void): () => void {
  if (!notificationCaptureAvailable()) return () => {}
  const handle = plugin.addListener('notificationCaptured', listener)
  return () => void handle.then((h) => h.remove()).catch(() => {})
}
