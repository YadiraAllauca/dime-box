## 1. Data

- [x] 1.1 `Debt` type, `debtId` on `Transaction` and `Recurring`; Dexie `version(5)` with migration test
- [x] 1.2 Backup schema, export/restore and round-trip test (old backups without debts)

## 2. Domain

- [x] 2.1 `src/domain/debts.ts`: `debtStatus` (interest split, outstanding) and `debtProjection` (payments left, payoff month, never-ends case), with tests

## 3. Repository

- [x] 3.1 `saveDebt`, `deleteDebt`, `addDebtPayment` (expense in "Debt payments", marks paid off, removes schedule), with tests
- [x] 3.2 Automatic payment schedule linked to the debt; `runRecurring` copies `debtId` and closes paid-off debts; test

## 4. UI

- [x] 4.1 Debts list with total owed, and new-debt form (with optional automatic payment)
- [x] 4.2 Debt detail: status, projection, record payment, payments list, edit and delete
- [x] 4.3 Wallet card with total owed; Settings link; routes

## 5. Verify

- [x] 5.1 `pnpm check` and `pnpm build` pass
