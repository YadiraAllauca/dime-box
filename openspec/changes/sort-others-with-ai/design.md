## Decisions

- **Which movements.** Income and expense movements whose category is a catch-all: the seeded "Other Expense" / "Other Income" (matched by id of the active category with that name) plus any the user picks on the screen. Transfers, debt payments (`debtId`) and loan movements (`loanId`) are never included: their category is set by the app.
- **Same client pattern as captures and the plan.** `client.messages.parse` + `zodOutputFormat`, SDK loaded with `import()`, key and model from Settings, `AiNotConfiguredError` without a key.
- **Group before sending.** Movements are grouped on the device by type and normalized payee (falling back to the note). One row per group: a short local key, type, payee or note, count, total, typical amount, first and last month. Claude assigns a category per group, not per movement. This keeps the request small, makes the review readable ("Uber, 14 movements") and sends less. At most 300 groups per request, biggest totals first; the rest wait for the next run.
- **Output.** `new_categories` (temporary key, name, kind, icon from the app's icon list, optional parent id) and `assignments` (group key → existing category id or new-category key, or "leave"). Prefer existing categories; a new one is proposed only when several groups share it.
- **Validation (`validateSort`, pure).** Drop new categories whose name duplicates an active one of the same kind (reuse the existing id instead), unknown icons fall back to the default, unknown parents are dropped. Drop assignments with unknown group keys, unknown targets, a target of the other kind (expense group → income category), archived targets, or a target that is itself a catch-all. A new category that ends with no assignment is not created.
- **Review.** Groups listed under their proposed category, each with a checkbox and a category picker to change the target. Nothing is written before "Apply".
- **Apply and undo.** `applySort` runs in one transaction: creates the kept categories, sets `categoryId` on the movements, and stores an undo record `{ createdCategoryIds, moves: [{ id, from }] }` in the `lastCategorySort` setting. `undoSort` restores each movement that still has the category the batch gave it, deletes created categories that are empty again, and clears the record. The setting is added to `DEVICE_ONLY_SETTING_KEYS`.
- **Plan placement.** `AiPlanSection` renders in `BudgetsView`, under the budget list, computing `monthlyPicture`, `categoryHistory` and goal forecasts there (moved into a small hook shared with `PlanView`). `PlanView` keeps steps 1 and 2 and a link "Set limits with Claude" to `/budgets`.
- **Nudge.** The plan section shows "Sort my Others first" when catch-all categories hold 10% or more of average monthly spending.

## Data leaving the device

For the sorter, per group: type, payee or note text, number of movements, total, typical amount, first and last month; plus the names, kinds and ids of active categories. Account names, balances, and movements outside the catch-all categories are not sent. The screen says this before the first request. The plan keeps sending aggregates only.

## Risks

- Payee text is personal data. Mitigated by the explicit start, the notice, and sending groups instead of raw rows.
- A wrong bulk move is costly to fix by hand. Mitigated by the review step and the one-tap undo.
