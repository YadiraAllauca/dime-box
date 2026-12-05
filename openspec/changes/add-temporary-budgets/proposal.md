## Why

Category budgets repeat every month or year, but some spending is one-off: a trip, a party, December gifts. These mix several categories over a few days or weeks and need their own limit. Once the occasion is over, the budget should stay as a record of what was spent, without new expenses landing in it.

## What Changes

- New **temporary budgets**: a name, a limit and a date range (for example "Trip", Jan 10–15, $300). They are not tied to a category.
- When saving an expense, the user can pick one active temporary budget (optional). Only budgets whose range includes the expense date and that have not ended are offered. The budget's progress is the sum of the expenses picked for it.
- Temporary budgets show the same status as category budgets (ok, "Almost there", "Over budget") and fire the same in-app and phone alerts, once per budget and level.
- After its end date a temporary budget is **finished**: it moves to a "Finished" history on the Budgets screen and is read-only. Its name, limit and dates can't be edited, and it can't be picked for new or edited expenses. It can still be deleted; its expenses are kept and only lose the link.
- Backups include temporary budgets and each expense's link to one.
- Monthly and yearly category budgets are unchanged.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `budgets`: adds temporary budgets, picking one on an expense, and the read-only finished history; alerts cover temporary budgets.
- `data-backup`: backups carry temporary budgets and the expense link.

## Impact

- Data: new `tempBudgets` table and an optional `tempBudgetId` on transactions (Dexie version 4, indexed). Backup schema gains both, optional so older backups still import.
- Domain: temporary budget progress, active/finished rules and alerts in `src/domain/` with tests.
- UI: Budgets screen (create form, active list, "Finished" section), a temporary budget detail page, and an optional "Budget" picker in the transaction editor.
