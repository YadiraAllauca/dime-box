## 1. Native

- [ ] 1.1 `WidgetBridge` Capacitor plugin: `update(snapshot)`, stores in SharedPreferences, refreshes widgets
- [ ] 1.2 `DimeBoxWidgetProvider` + layouts (2x2, 4x2) in the app's visual style
- [ ] 1.3 Deep-link intent filter for `dimebox://` and PendingIntents for buttons

## 2. Web

- [ ] 2.1 `src/features/widget/sync.ts`: build snapshot with ledger functions, debounce, push on change and on pause
- [ ] 2.2 Handle `appUrlOpen` deep links in the router
- [ ] 2.3 Setting: hide amounts on widget

## 3. Tests

- [ ] 3.1 Snapshot builder unit tests (month rollover, no budgets, hidden amounts)
- [ ] 3.2 Manual: add/edit/delete transaction → widget updates; buttons open the right screen
