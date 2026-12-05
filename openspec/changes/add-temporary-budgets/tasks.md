## 1. Data

- [x] 1.1 Add `TempBudget` and `Transaction.tempBudgetId` to `src/domain/types.ts`
- [x] 1.2 Dexie `version(4)`: `tempBudgets` table and `tempBudgetId` index on transactions; migration test from a v3 database with data
- [x] 1.3 Backup: Zod schemas for `tempBudgets` (default `[]`) and `tempBudgetId`; export, restore and a round-trip test, plus an old backup without them

## 2. Domain

- [x] 2.1 `src/domain/tempBudgets.ts`: `isFinished`, `isActive`, `canAssign(budget, expenseDate, now)`, `tempBudgetProgress(budget, txs)` and the finished/active/upcoming split, with Vitest tests
- [x] 2.2 Extend `pendingBudgetAlerts` (or add a sibling) for temporary budgets with keys `temp:<id>:<level>`; finished budgets never alert; tests

## 3. Repository

- [x] 3.1 `saveTempBudget` (create/update; refuses updates to a finished budget, validates name, limit > 0, end >= start)
- [x] 3.2 `deleteTempBudget`: removes it and clears `tempBudgetId` on its expenses atomically
- [x] 3.3 Saving a transaction checks the link with `canAssign` (keeps an existing link to a finished budget; drops it for income/transfers); tests

## 4. UI

- [x] 4.1 Budgets screen: "New temporary budget" form (name, limit, start, end), active/upcoming list with status, "Finished" section newest first
- [x] 4.2 Temporary budget detail: progress, dates, linked expenses; edit and delete while not finished; read-only with delete only when finished
- [x] 4.3 Transaction editor: optional "Budget" picker for expenses, offering only budgets that `canAssign`; message when saving is refused
- [x] 4.4 Alerts banner and phone notifications name temporary budgets

## 5. Verify

- [x] 5.1 `pnpm check` and `pnpm build` pass
