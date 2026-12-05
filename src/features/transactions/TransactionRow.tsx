import { clsx } from 'clsx'
import { format, isThisYear } from 'date-fns'
import { Repeat, Sparkles } from 'lucide-react'
import { Link } from 'react-router'
import { formatMoney } from '@/domain/money'
import type { Account, Category, Transaction } from '@/domain/types'
import { categoryFill } from '@/ui/categoryColors'
import { IconTile } from '@/ui/primitives'

export function TransactionRow({
  tx,
  category,
  account,
  toAccount,
  currency,
}: {
  tx: Transaction
  category: Category | undefined
  account: Account | undefined
  toAccount?: Account | undefined
  currency: string
}) {
  // Loan movements are named by their note ("Lent to Juan") and open the loan, not the editor.
  const loanMove = tx.loanId !== undefined && tx.type === 'transfer'
  const title = loanMove
    ? (tx.note ?? 'Loan')
    : tx.type === 'transfer'
      ? `${account?.name ?? '?'} → ${toAccount?.name ?? '?'}`
      : tx.payee || category?.name || (tx.type === 'income' ? 'Income' : 'Expense')
  const subtitle = loanMove ? (account?.kind === 'loan' ? toAccount?.name : account?.name) : tx.type === 'transfer' ? 'Transfer' : tx.payee ? category?.name : account?.name
  const signed = tx.type === 'expense' ? -tx.amount : tx.amount

  return (
    <Link to={tx.loanId ? `/loans/${tx.loanId}` : `/transactions/${tx.id}`} className="flex items-center gap-4 border-b border-line py-4 last:border-b-0">
      {tx.type === 'transfer' ? <IconTile icon="transfer" tone="chip" /> : <IconTile icon={category?.icon} fill={categoryFill(category)} />}
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[17px] font-medium">
          <span className="truncate">{title}</span>
          {tx.source === 'capture' && <Sparkles className="size-4 shrink-0 text-accent-ink" aria-label="Added from a captured message" />}
          {tx.recurringId && <Repeat className="size-4 shrink-0 text-muted" aria-label="Recurring" />}
        </span>
        <span className="block truncate text-sm text-muted">
          {subtitle ? `${subtitle}, ` : ''}
          {format(tx.date, isThisYear(tx.date) ? 'd MMM' : 'd MMM yyyy')}
        </span>
      </span>
      <span
        className={clsx(
          'text-[17px] font-bold tabular-nums',
          tx.type === 'income' && 'text-gain',
          tx.type === 'expense' && 'text-ink',
          tx.type === 'transfer' && 'text-muted',
        )}
      >
        {tx.type === 'transfer' ? formatMoney(tx.amount, currency) : formatMoney(signed, currency, { sign: tx.type === 'income' })}
      </span>
    </Link>
  )
}
