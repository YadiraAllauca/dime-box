## 1. Domain

- [x] 1.1 `pendingBudgetAlerts` + `budgetPeriodKey` in `src/domain/ledger.ts`
- [x] 1.2 Tests: first crossing, no repeat, warning→over, new period, straight to over

## 2. Navigation

- [x] 2.1 Budgets tab with over-count badge; Settings via avatar; remove Budgets from Wallet
- [x] 2.2 Budgets screen as top-level: summary card and status labels with icons

## 3. Alerts

- [x] 3.1 Device-only settings (`budgetAlertsSent`, `budgetNotifications`) excluded from backups
- [x] 3.2 Watcher in layout: live query, evaluate, record, banner
- [x] 3.3 Home "At risk" card
- [x] 3.4 Phone notifications via @capacitor/local-notifications with permission flow in Settings
