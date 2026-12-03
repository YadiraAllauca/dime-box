## Why

The user wants the photo, screenshot and voice options to open from the Expense and Income buttons on Home, not from icons in the header or inside the entry screen.

## What Changes

- Tapping Expense or Income on Home opens a bottom sheet with Type it, Photo, Screenshot and Voice.
- The header keeps only the inbox. The entry screen no longer shows the quick buttons.
- A new budget can be named when it is created. The detail button reads "Rename or edit".

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: quick options move from the entry screen to a sheet on Home.

## Impact

`HomePage`, the new `QuickAddSheet`, `TransactionEditor`, `BudgetsPage`, `BudgetDetailPage`.
