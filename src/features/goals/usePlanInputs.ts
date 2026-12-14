import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useState } from 'react'
import { db } from '@/db/db'
import { useBalances, useTransactions } from '@/db/hooks'
import { categoryHistory, goalForecast, monthlyPicture } from '@/domain/insights'

/** The numbers behind goals and the AI plan: the monthly picture, each category's history and each goal's forecast. */
export function usePlanInputs() {
  const txs = useTransactions()
  const goals = useLiveQuery(() => db.goals.toArray().then((g) => g.sort((a, b) => a.createdAt - b.createdAt)), [])
  const { byAccount, accounts } = useBalances()
  const [now] = useState(() => Date.now())
  const picture = useMemo(() => monthlyPicture(txs, now), [txs, now])
  const history = useMemo(() => categoryHistory(txs, picture), [txs, picture])
  const forecasts = useMemo(
    () => (goals ?? []).map((g) => ({ goal: g, forecast: goalForecast(g, g.accountId ? (byAccount.get(g.accountId) ?? 0) : 0, picture.left, now) })),
    [goals, byAccount, picture.left, now],
  )
  return { goals, accounts, picture, history, forecasts }
}
