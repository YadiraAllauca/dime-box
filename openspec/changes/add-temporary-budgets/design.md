## Context

Category budgets (`Budget`: `categoryId`, `limit`, `period`) live in `budgets`, with a unique index on `categoryId`. Their progress is computed from transactions by category and period (`budgetProgress` in `src/domain/ledger.ts`), and alerts come from `pendingBudgetAlerts`, keyed by budget id and period. The latest Dexie version is 3 (loans).

## Goals / Non-Goals

**Goals:**
- One-off budgets with a name, limit and date range, filled by expenses the user picks for them.
- Finished budgets kept as read-only history.
- Same status and alert behavior as category budgets.

**Non-Goals:**
- Category filters on temporary budgets, or counting expenses automatically by date.
- Repeating temporary budgets. Monthly and yearly category budgets already cover that.
- Income or transfers in a temporary budget.

## Decisions

- **Own table, not a new `Budget` kind.** `Budget` requires a category and has a unique `categoryId` index. A separate `TempBudget { id, name, limit, startDate, endDate, createdAt }` in a `tempBudgets` table keeps category budgets untouched.
- **Link on the transaction.** `Transaction.tempBudgetId?: string`, indexed so a budget's expenses load directly. Only expenses can carry it. Clearing the type to income or transfer drops the link.
- **Dates.** `startDate` is the start of its day and `endDate` the end of its day, local time, like `Recurring.endDate`. A budget is *active* at a moment when `startDate <= t <= endDate`, and *finished* when `now > endDate`. A budget that hasn't started yet is *upcoming*: listed, editable, but not pickable until it starts.
- **Pickable rule.** An expense can be linked to a budget only when the expense date is within its range and the budget is not finished. One pure function, `canAssign(budget, expenseDate, now)`, decides this, and both the picker and the save path use it. An expense already linked to a finished budget keeps its link when edited, so editing an old expense doesn't silently remove it from history. But the user can't link it to a different finished budget.
- **Read-only.** Finished budgets have no edit form. The repo's update function refuses changes to a finished budget, so the rule doesn't depend on the UI. Delete stays allowed. It removes the budget and clears `tempBudgetId` on its expenses in one Dexie transaction.
- **Progress and alerts.** `tempBudgetProgress(budget, txs)` returns the same `BudgetProgress`-like shape (spent, remaining, ratio, status), so `STATUS_LABEL` and the status visuals are reused. Alerts reuse the same sent-key set with key `temp:<id>:<level>` (the whole range is one period). Finished budgets never alert.
- **Migration.** Dexie `version(4)`: add `tempBudgets: 'id'` and the `tempBudgetId` index on `transactions`. Existing rows need no change. A migration test opens a v3 database with data and checks it survives.
- **Backup.** `tempBudgets` array (`.default([])`) and optional `tempBudgetId` on transactions, both validated with Zod. Restore clears and refills the table with the others. `BACKUP_VERSION` stays 1 because the fields are optional.

## Risks / Trade-offs

- [The user forgets to pick the budget on an expense] → The picker sits right after the category in the editor, and the budget detail lists its expenses, so a missing one is easy to spot. Linking later is possible while the budget is active.
- [Editing an expense's date can move it outside its budget's range] → On save, a link that no longer passes `canAssign` (and wasn't already on a finished budget) is refused with a message instead of being dropped silently.
- [Uncommitted `add-loans` uses version 3] → This change takes version 4 and must land after it.

## Data leaving the device

None.
