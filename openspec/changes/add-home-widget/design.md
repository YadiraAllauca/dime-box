## Context

IndexedDB lives inside the WebView and native code can't read it. The widget needs a tiny, pre-computed snapshot.

## Goals / Non-Goals

**Goals:** glanceable numbers, 1-tap entry, no battery cost.
**Non-Goals:** entering amounts inside the widget, and interactive lists.

## Decisions

- **Snapshot push model:** `WidgetBridge.update({ currency, monthSpent, monthIncome, budgetLeft?, pending, updatedAt })` writes to SharedPreferences and calls `AppWidgetManager.updateAppWidget`. Triggered from a debounced Dexie `on('changes')`-style hook (or after each repo write), and on app pause.
- **Formatting happens in JS** (the same `formatMoney`) and is passed as strings, so the widget matches the app exactly.
- **Deep links:** `dimebox://new?type=expense` handled by `@capacitor/app` `appUrlOpen`, then routed with React Router.
- **No periodic updates** (`updatePeriodMillis = 0`). The widget only changes when the data does. Month rollover is handled by showing "as of <date>" when the snapshot is from a previous month.

## Data leaving the device

None.

## Risks / Trade-offs

- [Amounts visible on the home screen] → setting "Hide amounts on widget" shows dots instead.
- [Snapshot stale if app killed mid-write] → updated again on next open; staleness label covers month rollover.
