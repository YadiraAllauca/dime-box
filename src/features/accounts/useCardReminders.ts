import { useEffect } from 'react'
import { useAccounts, useTransactions } from '@/db/hooks'
import { useSettings } from '@/db/settings'
import { cardReminders } from '@/domain/cards'
import { syncScheduledNotifications } from '@/ui/notify'

const GROUP = 'card-reminders'

/** Where a card reminder or a Home due row leads: the card, ready to pay. */
export const payCardPath = (accountId: string) => `/accounts/${accountId}?pay=1`

/**
 * Android app: keeps the scheduled card reminders in step with the data. Every change happens
 * with the app open, so replanning here is enough for them to be right while it is closed.
 */
export function useCardReminders(): void {
  const accounts = useAccounts()
  const txs = useTransactions()
  const { cardReminders: enabled, baseCurrency } = useSettings()
  useEffect(() => {
    const now = Date.now()
    const plan = enabled ? cardReminders(accounts, txs, now, baseCurrency).filter((r) => r.at > now) : []
    void syncScheduledNotifications(GROUP, plan.map((r) => ({ key: r.key, title: r.title, body: r.body, at: r.at, path: payCardPath(r.accountId) }))).catch(() => undefined)
  }, [accounts, txs, enabled, baseCurrency])
}
