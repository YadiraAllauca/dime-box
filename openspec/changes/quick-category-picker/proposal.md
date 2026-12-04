## Why

When adding an expense or income, the category picker shows every category (more than 20), which pushes the account, date and Save button far down the screen. Adding or removing a category means leaving the form for Settings.

## What Changes

- The category picker in the transaction form shows at most two rows: the 7 most used categories plus a "More" tile.
- "More" expands the full list; "Less" collapses it. Picking a category collapses the list.
- Each category has an x in its corner that removes it from the app's lists right away (it is archived, so past transactions keep its name), with an Undo.
- A "New" button adds a category by name without leaving the form, and selects it.
- The selected category is always visible.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `categories`: the transaction form offers a short list first and lets the user add and remove categories in place.

## Impact

- `src/domain/quickCategories.ts` (new, pure, tested).
- `src/features/transactions/CategoryPicker.tsx` (new), `TransactionEditor.tsx`.
- No Dexie schema change, no new setting, no AI change.
