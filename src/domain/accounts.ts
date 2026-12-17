import type { Account, AccountKind, Minor } from './types'

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

/** Accounts in alphabetical order by name (case and accents ignored, "Bank 2" before "Bank 10"). */
export function sortAccountsByName<A extends Pick<Account, 'name' | 'createdAt'>>(accounts: readonly A[]): A[] {
  return [...accounts].sort((a, b) => collator.compare(a.name.trim(), b.name.trim()) || a.createdAt - b.createdAt)
}

/** The first account created: the default pick in forms, whatever order lists use. */
export function oldestAccount<A extends Pick<Account, 'createdAt'>>(accounts: readonly A[]): A | undefined {
  return accounts.reduce<A | undefined>((oldest, a) => (!oldest || a.createdAt < oldest.createdAt ? a : oldest), undefined)
}

/** Kinds that hold money you have: in real life they never go below zero. */
const NEVER_NEGATIVE: ReadonlySet<AccountKind> = new Set(['cash', 'bank', 'savings', 'wallet'])

/** Whether a balance below zero is normal for this kind (card debt, an account of unknown kind). */
export function canBeNegative(kind: AccountKind): boolean {
  return !NEVER_NEGATIVE.has(kind)
}

/** A balance that can't be real: a movement is missing, or the starting balance is wrong. */
export function needsBalanceCheck(account: Pick<Account, 'kind'>, balance: Minor): boolean {
  return balance < 0 && !canBeNegative(account.kind)
}

/** The starting balance that makes the account's balance equal `realBalance`, with its transactions untouched. */
export function startingBalanceFor(account: Pick<Account, 'initialBalance'>, currentBalance: Minor, realBalance: Minor): Minor {
  return account.initialBalance + (realBalance - currentBalance)
}
