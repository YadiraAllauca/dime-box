import { clsx } from 'clsx'
import { Delete } from 'lucide-react'
import { useState } from 'react'
import { calcPress, calcResult, calcStart, isQuantity, type CalcState } from '@/domain/calc'
import { formatMoney } from '@/domain/money'

const KEYS = ['1', '2', '3', '÷', '4', '5', '6', '×', '7', '8', '9', '−', '00', '0', 'back', '+'] as const
const OPS = new Set<string>(['÷', '×', '−', '+'])
const LABEL: Record<string, string> = { back: 'Delete last digit', '÷': 'Divide', '×': 'Multiply', '−': 'Minus', '+': 'Plus' }

/**
 * "Cash register" keypad with a built-in calculator: digits shift in from the
 * cents, operators chain amounts, and the result is reported on every press.
 */
export function Keypad({ value, onChange, currency }: { value: number; onChange: (v: number) => void; currency: string }) {
  const [state, setState] = useState<CalcState>(() => calcStart(value))
  const press = (key: string) => {
    const next = calcPress(state, key)
    setState(next)
    onChange(calcResult(next))
  }
  const fmt = (m: number) => formatMoney(m, currency)
  const expression = state.ops.length
    ? [
        ...state.terms.flatMap((t, i) => [isQuantity(state, i) ? String(t) : fmt(t), state.ops[i]!]),
        state.current ? (isQuantity(state) ? String(state.current) : fmt(state.current)) : '',
      ].join(' ')
    : ''

  return (
    <div className="mx-auto max-w-80">
      <div className="mb-3 flex h-9 items-center gap-2" aria-live="polite">
        <p className="min-w-0 flex-1 truncate text-right text-[15px] text-muted tabular-nums">{expression}</p>
        {expression && (
          <button type="button" onClick={() => press('=')} aria-label="Equals" className="h-9 rounded-full bg-ink px-4 text-[15px] font-bold text-white">
            =
          </button>
        )}
      </div>
      <div className="grid grid-cols-4 gap-x-4 gap-y-3">
        {KEYS.map((k) => {
          const isOp = OPS.has(k)
          const active = isOp && state.current === 0 && state.ops[state.ops.length - 1] === k
          return (
            <button
              key={k}
              type="button"
              onClick={() => press(k)}
              aria-label={LABEL[k] ?? k}
              aria-pressed={isOp ? active : undefined}
              className={clsx(
                'grid aspect-square place-items-center rounded-full text-[24px] font-medium',
                isOp ? (active ? 'bg-ink text-white' : 'bg-gain-soft text-ink active:bg-gain') : 'bg-surface active:bg-line',
              )}
            >
              {k === 'back' ? <Delete className="size-6" /> : k}
            </button>
          )
        })}
      </div>
    </div>
  )
}
