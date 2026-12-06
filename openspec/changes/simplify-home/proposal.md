## Why

Home spends its first screen on chrome: a header row holding only the avatar and the inbox, and three large Expense / Income / Transfer tiles. The type those tiles pick is chosen again in the editor's type switch, and Photo, Screenshot and Voice ignore it (Claude decides the type). The type filter pills also scroll sideways on narrow phones.

## What Changes

- The three Home tiles are replaced by one **Add** button in the center of the bottom tab bar, available on every tab. It opens the same quick add sheet (Type it, Photo, Screenshot, Voice). "Type it" opens the editor on Expense; the editor's type switch picks Income or Transfer.
- The Home header row is removed. The inbox button (with its count) and the profile avatar become small buttons on the "Total balance" line.
- The transaction list on Home is always visible instead of folded behind a "Transactions" card. Search and the type filter appear from a search button next to the heading; closing them clears the search and filter.
- The transaction type filter pills share the row width equally instead of scrolling horizontally.
- Home and Settings share a new look, within the current palette: a lime card like the one in Wallet (the balance on Home, the profile on Settings), Income and Expenses as two tiles, and Settings as grouped icon rows with switches. The tab bar becomes a floating pill.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `capture-inbox`: the quick add sheet opens from the Add button in the tab bar, not from per-type buttons on Home.
- `installable-app`: the tab bar contains an Add button.
- `ledger`: the Home list is shown directly; search and filters open on demand.

## Impact

- `src/app/Layout.tsx`, `src/features/home/HomePage.tsx`, `src/features/home/QuickAddSheet.tsx`, `src/features/transactions/TransactionList.tsx`, `src/features/settings/SettingsPage.tsx`. No data, AI or backup changes.
