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

export interface WalletSplit {
  /** Cash, bank and wallet balances, plus any card that is in the user's favour. */
  toSpend: Minor
  saved: Minor
  /** Money lent to others that hasn't come back yet. */
  lent: Minor
  /** What the cards owe plus the open debts, as a positive amount. */
  owed: Minor
  /** Everything the user has: to spend, saved and lent. */
  have: Minor
  /** What is left after paying everything owed. */
  yours: Minor
}

/** The wallet by purpose: what can be spent, what is saved, what was lent and what is owed. */
export function walletSplit(accounts: readonly Pick<Account, 'id' | 'kind'>[], byAccount: ReadonlyMap<string, Minor>, debts: Minor): WalletSplit {
  let toSpend = 0
  let saved = 0
  let lent = 0
  let owed = debts
  for (const a of accounts) {
    const v = byAccount.get(a.id) ?? 0
    if (a.kind === 'loan') lent += v
    else if (a.kind === 'savings') saved += v
    else if (a.kind === 'card' && v < 0) owed -= v
    else toSpend += v
  }
  const have = toSpend + saved + lent
  return { toSpend, saved, lent, owed, have, yours: have - owed }
}
