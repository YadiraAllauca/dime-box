## Why

Opening the app to log a coffee is friction. A home-screen widget shows the month's spending at a glance and opens the expense keypad in one tap.

## What Changes

- Android home-screen widget (AppWidget, 4x2 and 2x2 sizes) in the app's look: black tile, lime accent.
- Shows: spent this month, budget left (if a total or top budget exists), and items waiting in the review inbox.
- Buttons: "Expense" opens `/new?type=expense`, "Income" opens `/new?type=income`, tapping the inbox count opens `/capture`.
- The web app pushes a small snapshot to native storage whenever data changes, so the widget never reads IndexedDB.
- PWA fallback (no native code): the manifest shortcuts that already exist (long-press the app icon → New expense / New income).

Native (Capacitor) code: required. A local plugin plus an AppWidgetProvider in Kotlin.

## Capabilities

### New Capabilities
- `home-widget`: Android home-screen widget with monthly snapshot and quick-add deep links.

### Modified Capabilities

## Impact

- `android/app/src/main/java/app/dimebox/widget/*`, `res/layout/widget_*.xml`, `res/xml/widget_info.xml`, manifest receiver, deep-link intent filter.
- `src/features/widget/sync.ts`: computes the snapshot and calls the plugin after writes (debounced).
