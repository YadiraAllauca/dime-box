## Why

The transaction form picks a category from an icon grid where categories can be added and removed in place, but budgets, recurring schedules and the inbox review still use a plain drop-down. The owner wants the same picker everywhere.

## What Changes

- New budget, recurring schedule and inbox review forms use the icon category picker (two rows, More/Less, x to remove, New to add) instead of a drop-down.
- In the budget form, categories that already have a budget are not offered. A budget can now be added even when every existing category has one, by creating a category in place.
- These forms no longer preselect a category; the user picks one. In the inbox, Claude's suggested category is still preselected.
- In the inbox review, changing the type clears the chosen category (it belonged to the other type).

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `categories`: one category picker is used wherever a category is chosen.

## Impact

- `src/features/transactions/CategoryPicker.tsx` (`excludeIds`, `onCard`), `src/features/budgets/BudgetsPage.tsx`, `src/features/recurring/RecurringPage.tsx`, `src/features/capture/CapturePage.tsx`.
