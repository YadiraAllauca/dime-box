## Why

Budgets were buried at the bottom of the Wallet screen, mixed with accounts, and going over a limit went unnoticed until the user opened that screen. Budgets need their own place and the app needs to tell the user when a limit is close or passed.

## What Changes

- Budgets get their own tab in the bottom bar (Home, Transactions, Budgets, Reports, Wallet). Settings moves to the profile avatar on Home. The Budgets link is removed from Wallet.
- The Budgets screen gets a period summary: total budgeted, spent, left, and counts of budgets near or over their limit. Each budget shows a status label with an icon, so the status is never shown by color alone.
- Budget alerts:
  - In-app banner right after any change that pushes a budget to 80% ("almost there") or past 100% ("over budget"), whether from manual entry, editing, or an accepted capture.
  - Home shows an "At risk" card listing budgets that are near or over.
  - The Budgets tab shows a badge with the number of budgets over their limit.
  - Optional phone notification (Settings → Budget alerts), through `@capacitor/local-notifications` (Android) or the Notification API (PWA).
- Each alert fires once per budget, period and level. It does not repeat on every app open.

Native (Capacitor) code: only the official `@capacitor/local-notifications` plugin. No custom native code.

## Capabilities

### New Capabilities

### Modified Capabilities
- `budgets`: own navigation destination, period summary, status labels, alerts.
- `installable-app`: tab bar layout changes (Budgets tab, Settings via avatar).

## Impact

- `src/app/Layout.tsx` (tabs, badge, alert banner), `src/features/budgets/*`, `src/features/home/HomePage.tsx`, `src/features/accounts/AccountsPage.tsx`, settings.
- `src/domain/ledger.ts`: pure alert detection with tests.
- New device-only setting `budgetAlertsSent` (excluded from backups like the API key) and `budgetNotifications`.
- New dependency `@capacitor/local-notifications`.
