import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'

export interface Settings {
  /** Anthropic API key, entered by the user. Never exported. */
  anthropicApiKey: string
  /** Claude model used for classification. */
  aiModel: string
  /** Run AI classification automatically for new captures. */
  aiAutoClassify: boolean
  /** Save confident AI captures without review. */
  autoSaveCaptures: boolean
  /** Account used when a capture doesn't name one. Empty = first active account. */
  captureAccountId: string
  /** Voice entry language; empty = the phone's language. */
  voiceLanguage: '' | 'es' | 'en'
  baseCurrency: string
  displayName: string
  /** Mask balance amounts on Home. Device-only. */
  hideBalances: boolean
  /** Also deliver budget alerts as phone notifications. Device-only. */
  budgetNotifications: boolean
  /** Schedule phone notifications for card statements and due dates. Device-only. */
  cardReminders: boolean
  /** Alert keys already announced (`budgetId:period:level`). Device-only. */
  budgetAlertsSent: string[]
  /** Last plan from Claude, see `domain/budgetPlan.ts`. Validated with `StoredPlanSchema` when read. */
  budgetPlan: unknown
  /** Undo record of the last "Sort Others" batch, see `domain/categorySort.ts`. Device-only. */
  lastCategorySort: unknown
}

export const DEFAULT_SETTINGS: Settings = {
  // Placeholder: the real key is pasted in Settings → AI and stays on the device.
  anthropicApiKey: '',
  aiModel: 'claude-opus-5-5',
  aiAutoClassify: true,
  autoSaveCaptures: true,
  captureAccountId: '',
  voiceLanguage: '',
  baseCurrency: 'USD',
  displayName: '',
  hideBalances: false,
  budgetNotifications: false,
  cardReminders: true,
  budgetAlertsSent: [],
  budgetPlan: null,
  lastCategorySort: null,
}

/**
 * Keys that stay on this device and are never exported or overwritten by an
 * import: secrets, and per-phone state such as which alerts were shown.
 */
export const DEVICE_ONLY_SETTING_KEYS: ReadonlySet<string> = new Set<keyof Settings>([
  'anthropicApiKey',
  'hideBalances',
  'budgetNotifications',
  'cardReminders',
  'budgetAlertsSent',
  'lastCategorySort',
])

export async function getSettings(): Promise<Settings> {
  const rows = await db.settings.toArray()
  const stored = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Partial<Settings>
  return { ...DEFAULT_SETTINGS, ...stored }
}

export async function setSetting<K extends keyof Settings>(key: K, value: Settings[K]): Promise<void> {
  await db.settings.put({ key, value })
}

export function useSettings(): Settings {
  return useLiveQuery(getSettings, [], DEFAULT_SETTINGS)
}
