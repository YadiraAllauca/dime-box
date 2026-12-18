## Why

The month shown at the top of Home is only a label: there is no way to look at an earlier month without going to Reports.

## What Changes

- The month label on Home is a button that opens a sheet to pick any month between the first transaction and today.
- Swiping left or right on Home goes to the next or the previous month.
- The month summary and the transaction list show the chosen month. Search still looks through every transaction.
- The chosen month is kept in the URL, so going back from a transaction returns to it.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ledger`: the Home transaction list follows the chosen month.

## Impact

- `src/domain/monthNav.ts` (new), `src/features/home/HomePage.tsx`, `src/features/home/MonthSheet.tsx` (new), `src/features/home/MonthGauges.tsx`.
