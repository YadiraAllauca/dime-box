import type { AccountKind } from '@/domain/types'

export const ACCOUNT_KINDS: Array<{ value: AccountKind; label: string; icon: string }> = [
  { value: 'cash', label: 'Cash', icon: 'wallet' },
  { value: 'bank', label: 'Bank account', icon: 'landmark' },
  { value: 'card', label: 'Credit card', icon: 'credit-card' },
  { value: 'savings', label: 'Savings', icon: 'piggy-bank' },
  { value: 'wallet', label: 'Digital wallet', icon: 'smartphone' },
  { value: 'other', label: 'Other', icon: 'circle-ellipsis' },
]
