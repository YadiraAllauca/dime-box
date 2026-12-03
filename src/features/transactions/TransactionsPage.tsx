import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useCategoryMap, useTransactions } from '@/db/hooks'
import { inputClass, Screen } from '@/ui/primitives'
import { TransactionList, TypeChips, type TypeFilter } from './TransactionList'

export function TransactionsPage() {
  const txs = useTransactions()
  const categories = useCategoryMap()
  const [filter, setFilter] = useState<TypeFilter>('all')
  const [query, setQuery] = useState('')

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return txs.filter((t) => {
      if (filter !== 'all' && t.type !== filter) return false
      if (!q) return true
      const hay = [t.payee, t.note, t.categoryId && categories.get(t.categoryId)?.name].join(' ').toLowerCase()
      return hay.includes(q)
    })
  }, [txs, filter, query, categories])

  return (
    <Screen title="Transactions">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search payee, note or category"
          aria-label="Search transactions"
          className={`${inputClass} pl-12`}
        />
      </div>
      <div className="mt-3">
        <TypeChips value={filter} onChange={setFilter} />
      </div>
      <div className="mt-4">
        <TransactionList txs={shown} />
      </div>
    </Screen>
  )
}
