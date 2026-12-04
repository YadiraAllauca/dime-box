/** Integer amount in minor units (e.g. cents). Never a float. */
export type Minor = number

export type TransactionType = 'income' | 'expense' | 'transfer'
export type CategoryKind = 'income' | 'expense'
export type AccountKind = 'cash' | 'bank' | 'card' | 'savings' | 'wallet' | 'other'

export interface Account {
  id: string
  name: string
  kind: AccountKind
  currency: string
  initialBalance: Minor
  /** Last 4 digits shown on the card tile, optional. */
  mask?: string
  archived: boolean
  createdAt: number
}

export interface Category {
  id: string
  name: string
  kind: CategoryKind
  /** lucide icon name, see `ui/CategoryIcon.tsx`. */
  icon: string
  /** Pastel tile color key, see `ui/categoryColors.ts`. */
  color?: string
  /** Optional parent for sub-categories. */
  parentId?: string
  archived: boolean
  createdAt: number
}

export interface Transaction {
  id: string
  type: TransactionType
  /** Always positive; `type` carries the sign. */
  amount: Minor
  accountId: string
  /** Destination account for transfers. */
  toAccountId?: string
  /** Absent for transfers. */
  categoryId?: string
  /** Epoch ms of when the money moved. */
  date: number
  payee?: string
  note?: string
  /** Where the record came from. */
  source: 'manual' | 'capture'
  /** Schedule that created it, see `Recurring`. */
  recurringId?: string
  createdAt: number
  updatedAt: number
}

export type RecurringFrequency = 'daily' | 'weekly' | 'monthly' | 'yearly'

/** A schedule that creates one expense, income or transfer per period, see `domain/recurring.ts`. */
export interface Recurring {
  id: string
  type: TransactionType
  amount: Minor
  accountId: string
  /** Destination account; transfers only. */
  toAccountId?: string
  /** Absent for transfers. */
  categoryId?: string
  /** Name shown on the schedule; becomes the payee (or the note of a transfer). */
  payee?: string
  frequency: RecurringFrequency
  /** Epoch ms of the first occurrence (12:00 local); later ones keep its day. Fixed once created. */
  startDate: number
  /** Last moment an occurrence may fall on (end of that day), if it ends. */
  endDate?: number
  /** How many occurrences have been created so far. */
  generated: number
  createdAt: number
}

export interface Budget {
  id: string
  categoryId: string
  /** Limit per period, minor units. */
  limit: Minor
  period: 'monthly' | 'yearly'
  createdAt: number
}

export type CaptureOrigin = 'paste' | 'share' | 'notification' | 'email' | 'voice' | 'screenshot' | 'photo'

/** A downscaled image, kept as base64 so it stores and sends as-is. */
export interface CaptureImage {
  mediaType: 'image/jpeg' | 'image/png' | 'image/webp'
  /** Base64 without the data: prefix. */
  data: string
}
export type CaptureStatus = 'pending' | 'suggested' | 'accepted' | 'dismissed' | 'failed'

/** AI (or rule) suggestion for a captured message. */
export interface CaptureSuggestion {
  isTransaction: boolean
  type: TransactionType
  amount: Minor
  currency?: string
  payee?: string
  categoryId?: string
  accountId?: string
  /** Transfers: destination account. */
  toAccountId?: string
  date?: number
  confidence: number
}

/** Raw text captured from outside the app, waiting for review. */
export interface CaptureItem {
  id: string
  origin: CaptureOrigin
  /** App package (notifications) or sender (email), when known. */
  sourceApp?: string
  text: string
  /** Screenshot waiting for extraction; cleared once it has been read. */
  image?: CaptureImage
  receivedAt: number
  status: CaptureStatus
  suggestion?: CaptureSuggestion
  error?: string
  /** Why it waits for review when auto-save is on. */
  reviewReason?: string
  /** Id of the capture this one was split from (several transactions in one input). */
  groupId?: string
  /** Position within its group, to keep the order of the source. */
  groupIndex?: number
  /** Saved or dismissed by auto-save rather than by the user. */
  autoHandled?: boolean
  transactionId?: string
}

export interface SettingRow {
  key: string
  value: unknown
}
