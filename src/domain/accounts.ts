import type { Account } from './types'

const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })

/** Accounts in alphabetical order by name (case and accents ignored, "Bank 2" before "Bank 10"). */
export function sortAccountsByName<A extends Pick<Account, 'name' | 'createdAt'>>(accounts: readonly A[]): A[] {
  return [...accounts].sort((a, b) => collator.compare(a.name.trim(), b.name.trim()) || a.createdAt - b.createdAt)
}

/** The first account created: the default pick in forms, whatever order lists use. */
export function oldestAccount<A extends Pick<Account, 'createdAt'>>(accounts: readonly A[]): A | undefined {
  return accounts.reduce<A | undefined>((oldest, a) => (!oldest || a.createdAt < oldest.createdAt ? a : oldest), undefined)
}
