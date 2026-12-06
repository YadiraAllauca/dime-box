## Why

The transaction list shows each date twice: the day heading says "Today" and every row under it repeats "Cash, 6 Dec". The heading is centered and spells out the year ("3 December 2026") even for the current year, so it takes space without adding anything.

## What Changes

- The day heading is the only place the date is shown. It reads "Today", "Yesterday", or a short date with the weekday ("Thu, 3 Dec"); the year is added only for other years ("Thu, 3 Dec 2025").
- The heading is left-aligned and shows the day's net total (income minus expenses) on the right.
- Rows no longer show the date. The second line keeps what it had before the date: the account, or the category when a payee is the title.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ledger`: the transaction list shows the date once per day, with the day's net total.

## Impact

- `src/domain/dayGroups.ts` (new, pure, tested): grouping by day, day label, day net total.
- `src/features/transactions/TransactionList.tsx`, `TransactionRow.tsx`.
- Every screen that uses `TransactionList` changes with it: Home, account detail, budget detail, temporary budget detail, debt detail.
- No Dexie schema change, no new setting, no AI change.
