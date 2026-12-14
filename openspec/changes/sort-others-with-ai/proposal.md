## Why

Movements that land in "Other Expense" and "Other Income" can't be budgeted or understood: a limit on spending nobody can name does nothing, and the AI plan has to skip that money. The owner wants Claude to propose real categories for those movements and to move them in bulk. The AI plan also sits in the wrong place: it produces budget limits but lives as step 3 of the Goals view.

## What Changes

- New "Sort my Others" action: Claude reads the movements in catch-all categories, proposes categories to create and a category for each movement. The user reviews, edits the selection and applies in bulk. One tap undoes the whole batch.
- This is the first AI feature besides captures that sends individual movements (payee, note, amount, date). It has its own notice and nothing is sent before the user starts it.
- "Plan next month with Claude" moves from the Goals view to the Budgets view. The Goals view keeps goals, the monthly picture and a link to the plan. When catch-all categories hold a meaningful share of spending, the plan section offers "Sort my Others" first.

Plain web code only; no native (Capacitor) code. Uses the Anthropic key from Settings.

## Capabilities

### New Capabilities

- `category-sorter`: Claude-proposed categories and bulk recategorization of catch-all movements, reviewed, applied and undoable.

### Modified Capabilities

- `budget-planner`: the plan is asked for and reviewed in the Budgets view, and points to the sorter when much spending is unsorted.

## Impact

- `src/domain/categorySort.ts` (request, output schema, validation) with tests; `src/features/ai/sorter.ts` (lazy-loaded SDK).
- `src/db/repo.ts`: apply and undo a batch in one Dexie transaction, with tests. No schema version change: the undo record is a device-only setting.
- New sorter screen and route; `BudgetsPage`, `PlanPage`, `AiPlanSection` for the move.
