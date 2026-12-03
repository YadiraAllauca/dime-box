## Context

Budget progress is already computed by `budgetProgress()`. What's missing is a trigger that notices when a status changes, and somewhere to surface it.

## Goals / Non-Goals

**Goals:** notice threshold crossings from any write path. Alert once. Work offline.
**Non-Goals:** background checks while the app is closed (nothing changes then, since all writes happen in the app), and per-budget custom thresholds (80% is fixed for now).

## Decisions

- **Single watcher in the layout.** A live query over budgets and this year's transactions recomputes progress after any write. `pendingBudgetAlerts(progress, sent, now)` (pure) returns alerts whose key `budgetId:period:level` isn't in the `sent` set. The watcher records the keys, shows the banner, and sends a notification if enabled. Because it watches the data and not specific buttons, manual entries, edits, and accepted captures are all covered.
- **First run is silent for old data.** On the first evaluation after install, existing crossings are recorded without a banner. The Home card still shows them.
- **Levels:** `warning` at 80% and above, `over` above 100%. Going straight to over fires only the `over` alert.
- **Sent keys are device-only** (excluded from backups) so importing a backup on another phone doesn't silence its alerts, and the list is pruned to the current and previous period.
- **Notifications:** `LocalNotifications.schedule()` with immediate delivery. Permission is requested only when the user turns the setting on.

## Data leaving the device

None.

## Risks / Trade-offs

- [Notification permission denied] → the setting shows that it's blocked and in-app alerts keep working.
- [Editing a transaction down and up again] → no repeat alert in the same period. Acceptable: the Home card still reflects the current state.
