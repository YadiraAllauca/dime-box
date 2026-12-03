## Why

A budget is the limit set on an expense category, so a separate name confused the user. They asked to remove it.

## What Changes

- Remove the optional budget name. Budgets always show their category name.
- The budget detail stays: progress, Edit (limit and period), Remove, and the expenses list.

## Capabilities

### New Capabilities

### Modified Capabilities
- `budgets`: detail without a name.

## Impact

`Budget` type, backup schema, `saveBudget`, budget screens, alerts, Home. A name already stored is ignored.
