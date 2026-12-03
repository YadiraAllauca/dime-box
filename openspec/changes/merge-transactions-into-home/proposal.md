## Why

Home shows the last few transactions and the Transactions tab shows all of them with search and filters. Two screens for the same list is one more place to go; the user wants a single screen.

## What Changes

- Home lists every transaction (grouped by day) with the search box and the type filter, below the balance and quick actions.
- The Transactions tab and screen are removed. The tab bar has four tabs: Home, Budgets, Reports, Wallet.
- The old `/transactions` address redirects to Home. Opening a single transaction (`/transactions/:id`) is unchanged.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ledger`: the transaction list, with its filter and search, lives on Home.
- `installable-app`: the tab bar no longer has a Transactions tab.

## Impact

- `src/features/home/HomePage.tsx`, `src/app/Layout.tsx`, `src/app/router.tsx`; `src/features/transactions/TransactionsPage.tsx` is deleted.
- `src/domain/ledger.ts`: the filter/search logic moves here as a pure function with tests.
- No data, AI or backup changes.
