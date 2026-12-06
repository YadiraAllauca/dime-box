## Why

Tapping a date opens Android's own date dialog, which looks nothing like the rest of the app and behaves differently per WebView version. The owner wants a calendar that matches the app.

## What Changes

- Date fields open an in-app month calendar in a bottom sheet, styled with the app's tokens. Days before a field's earliest allowed date are disabled.
- A date is set by tapping a day (or the Today shortcut). The date-and-time field of a transaction adds hour and minute boxes to the same sheet and is confirmed with Apply.
- The day-of-month grid for debts is renamed `DayOfMonthPicker` so it does not clash with the library's `DayPicker`. No behavior change.

Out of scope: picking a start and end as one range, and the month/year arrows in Reports.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

- `date-picker`: how date fields are shown and picked.

### Modified Capabilities

_None._

## Impact

- New dependency: `@daypicker/react` (v10). It uses the `date-fns` already installed.
- Edited: `src/ui/DateField.tsx` (same props, so the forms that use it do not change), `src/index.css` (calendar colors).
- Renamed: `src/features/debts/DayPicker.tsx` → `DayOfMonthPicker.tsx`, and its import in `DebtForm.tsx`.
- New: `src/ui/DateField.test.tsx`.
