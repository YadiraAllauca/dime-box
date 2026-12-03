## Why

The user wants to rename budgets, and to tap a budget or an account to see the movements behind it.

## What Changes

- Budgets get an optional `name`, shown instead of the category name. Backups carry it, and no Dexie index changes.
- Tapping a budget opens `/budgets/:id`. It shows progress, an edit form (name, limit, period), Remove, and the budget's expenses for the current period, with a switch to see every expense in that category.
- Tapping an account opens `/accounts/:id`. It shows the balance, an Edit button (the form moves to `/accounts/:id/edit`), and the account's movements: expenses, income, and transfers in or out, with filter chips.
- The day-grouped list is extracted from the Transactions screen and reused.

## Capabilities

### New Capabilities

### Modified Capabilities
- `budgets`: names and detail view.
- `accounts`: detail view.

## Impact

`Budget` type, backup schema, `saveBudget`, alert messages, `BudgetsPage`, the new `BudgetDetailPage`, `AccountsPage`, the new `AccountDetailPage`, routes, layout, the new `TransactionList`.
