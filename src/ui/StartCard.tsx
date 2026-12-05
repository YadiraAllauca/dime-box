import { clsx } from 'clsx'
import { ChevronRight, type LucideIcon } from 'lucide-react'

export type StartOption = { key: string; title: string; body: string; Icon: LucideIcon; tile: string; onClick: () => void }

/**
 * The one way to start adding something on the Plan tab: a card with a title, one line of
 * why, and a row per kind. Used as the empty state and as the chooser behind the header's +.
 */
export function StartCard({ title, note, options }: { title: string; note: string; options: readonly StartOption[] }) {
  const id = `start-${options.map((o) => o.key).join('-')}`
  return (
    <section className="rounded-card bg-surface p-2" aria-labelledby={id}>
      <h2 id={id} className="px-3 pt-3 pb-1 text-lg font-semibold">{title}</h2>
      <p className="px-3 pb-2 text-sm text-muted">{note}</p>
      {options.map(({ key, title: label, body, Icon, tile, onClick }) => (
        <button
          key={key}
          type="button"
          onClick={onClick}
          className="flex w-full items-center gap-4 rounded-tile p-3 text-left active:bg-chip focus-visible:outline-2 focus-visible:outline-ink"
        >
          <span className={clsx('grid size-12 shrink-0 place-items-center rounded-tile text-ink', tile)}>
            <Icon className="size-6" aria-hidden strokeWidth={2.25} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">{label}</span>
            <span className="block text-sm text-muted">{body}</span>
          </span>
          <ChevronRight className="size-5 shrink-0 text-muted" aria-hidden />
        </button>
      ))}
    </section>
  )
}
