## Context

`TransactionList` groups the visible rows by day and prints a centered heading from `dayLabel` (`d MMMM yyyy`). `TransactionRow` appends `d MMM` to its second line, so the date appears in both places. The list draws 40 rows at a time (infinite scroll) and groups only the rows drawn so far.

## Goals / Non-Goals

**Goals:** show the date once; make the heading useful by adding the day's net total.

**Non-Goals:** showing the time of day (CSV imports have no real time), month headings, sticky headings, changing what the row title or second line means.

## Decisions

- **Pure functions in `src/domain/dayGroups.ts`:**
  - `groupByDay(txs)` returns `{ day, txs, net }[]` in input order. `net` is income minus expenses in integer minor units; transfers add nothing. `hasNet` is false when the day has no income or expense, so a transfers-only day shows no total.
  - `dayLabel(day, now)` returns "Today", "Yesterday", `EEE, d MMM` for the current year, or `EEE, d MMM yyyy` otherwise. `now` is a parameter so tests don't depend on the clock.
- **Totals come from the whole list, not the rows drawn.** Group the full `txs` first, then cut what is drawn to the first `shown` rows. Otherwise a day split across a scroll page would show a partial total that changes while scrolling.
- **The total follows the list it sits in.** With a filter or search on, or on a budget or account screen, the day total sums the rows of that list. It is not the day's total for the whole app.
- **Transfers count as zero everywhere,** including the account detail screen. A per-account signed total there would need the list to know which account it belongs to; left out to keep `TransactionList` free of that.
- **Total style:** `text-sm font-medium text-muted tabular-nums`, with a "+" on a positive net, formatted with `formatMoney`. Same weight as the heading so it reads as part of it and doesn't compete with row amounts.
- **Row:** drop the date and the `isThisYear` import. The second line is omitted when there is nothing to show.

## Risks / Trade-offs

- On the account detail screen a day with only a transfer shows no total, though the account balance moved → accepted; the row amount shows it.
- A row seen outside a day group would have no date → `TransactionRow` is only rendered by `TransactionList`.

## Data leaving the device

None.
