/** Integer amount in minor units (e.g. cents). Never a float. */
export type Minor = number

export type TransactionType = 'income' | 'expense' | 'transfer'
export type CategoryKind = 'income' | 'expense'
/** `loan` is the single internal account that holds money lent to others; it is never picked by the user. */
export type AccountKind = 'cash' | 'bank' | 'card' | 'savings' | 'wallet' | 'other' | 'loan'

/** Billing settings of a credit card account, see `domain/cards.ts`. */
export interface CardSettings {
  /** Day of the month the statement closes, 1–31 (a shorter month closes on its last day). Set together with `dueDay`. */
  closingDay?: number
  /** Day of the month the statement is due, 1–31. */
  dueDay?: number
  /** Account that usually pays the card. */
  payFromAccountId?: string
  /** Credit limit, minor units. */
  creditLimit?: Minor
}

export interface Account {
  id: string
  name: string
  kind: AccountKind
  currency: string
  initialBalance: Minor
  /** Last 4 digits shown on the card tile, optional. */
  mask?: string
  /** Only on accounts of kind `card`. */
  card?: CardSettings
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
  /** Loan it belongs to (lending, repayment or interest), see `Loan`. */
  loanId?: string
  /** Temporary budget it counts toward; expenses only, see `TempBudget`. */
  tempBudgetId?: string
  /** Debt this expense pays, see `Debt`. */
  debtId?: string
  createdAt: number
  updatedAt: number
}

/**
 * Money lent to someone. Only the terms live here; what was lent and what came back
 * are transactions tagged with `loanId`, see `domain/loans.ts`.
 */
export interface Loan {
  id: string
  person: string
  /** Amount lent, minor units. Fixed once created. */
  principal: Minor
  /** Account the money left from. */
  accountId: string
  /** Epoch ms of the day it was lent. */
  lentDate: number
  /** Expected return date (end of that day), if agreed. */
  dueDate?: number
  /** Total expected back. Exactly one of this or `rateBps` is set. */
  expectedTotal?: Minor
  /** Simple interest rate in basis points (100 = 1%) per `ratePer`. */
  rateBps?: number
  ratePer?: 'month' | 'year'
  note?: string
  /** Set when the user accepted the loan as repaid with less than expected. */
  closedAt?: number
  createdAt: number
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
  /** Debt each occurrence pays; set for a debt's automatic monthly payment. */
  debtId?: string
  createdAt: number
}

/**
 * Money the owner owes. Payments are expenses tagged with `debtId`; what is still owed
 * comes from them, see `domain/debts.ts`.
 */
export interface Debt {
  id: string
  lender: string
  /** Amount borrowed (owed on `startDate`), minor units. */
  balance: Minor
  /** Epoch ms (noon local) of the day it was borrowed. Payments before that day don't count. */
  startDate: number
  /** Usual monthly payment, if there is one. */
  installment?: Minor
  /** Day of the month the payment is due, 1–28. */
  paymentDay?: number
  /** Yearly interest rate in basis points (1200 = 12%). */
  rateBps?: number
  note?: string
  /** Set when what is owed reached zero. */
  paidOffAt?: number
  createdAt: number
}

/** Something to save for. Progress is the balance of `accountId`, see `domain/insights.ts`. */
export interface Goal {
  id: string
  name: string
  target: Minor
  /** End of the day it should be reached by, if any. */
  targetDate?: number
  /** Account where the money for it is kept. */
  accountId?: string
  createdAt: number
}

/**
 * A one-off budget for an occasion (a trip, a party). Not tied to a category: it counts the
 * expenses linked to it with `Transaction.tempBudgetId`. Read-only once it has ended, see `domain/tempBudgets.ts`.
 */
export interface TempBudget {
  id: string
  name: string
  /** Limit for the whole range, minor units. */
  limit: Minor
  /** Epoch ms of the first day's start (00:00 local). */
  startDate: number
  /** Epoch ms of the last day's end (23:59:59.999 local). */
  endDate: number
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
  /** Read from a list of movements that names no account: waits for the user to choose one. */
  needsAccount?: boolean
  /** Id of the capture this one was split from (several transactions in one input). */
  groupId?: string
  /** Position within its group, to keep the order of the source. */
  groupIndex?: number
  /** Saved or dismissed by auto-save rather than by the user. */
  autoHandled?: boolean
  /** Why it was ignored or merged automatically, when that isn't obvious (transfers between own accounts). */
  autoNote?: string
  /** Note for its transaction when the text is too long to be one (a bank e-mail): the line the movement was read from. */
  note?: string
  transactionId?: string
}

/** A bank e-mail already brought in, so it is never added twice. */
export interface EmailSeen {
  /** `mailbox id:Gmail message id`. */
  id: string
  seenAt: number
}

/** One Gmail account read through its own Apps Script. Holds a secret: stays on the device, never in backups. */
export interface EmailBox {
  id: string
  name: string
  /** Bank addresses written into this mailbox's script. */
  senders: string[]
  /** Script URL and key. Both missing = not connected yet. */
  url?: string
  key?: string
  /** When it was connected: older e-mails are never imported. */
  connectedAt?: number
  /** Start of the last successful sync. */
  syncedAt?: number
  /** Why the latest sync failed. */
  error?: string
  createdAt: number
}

export interface SettingRow {
  key: string
  value: unknown
}
