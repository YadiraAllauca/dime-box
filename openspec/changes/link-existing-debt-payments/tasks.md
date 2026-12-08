## 1. Domain

- [x] 1.1 `debtStatus` counts payments from the start of the borrowed day, with test
- [x] 1.2 `paymentCandidates` (filter and ranking) and `linkEffect` (start date and resulting status), with tests

## 2. Repository

- [x] 2.1 `linkDebtPayments` and `unlinkDebtPayment`, with tests (nothing else changes, start date moves, paid off and reopened, invalid selection links nothing)

## 3. UI

- [x] 3.1 "Amount borrowed" and "Borrowed on" in the debt form
- [x] 3.2 "Link existing payments" on the debt screen: search, multi-select, preview
- [x] 3.3 Unlink from the transaction screen
- [x] 3.4 Screen test: link from the debt, then unlink

## 4. Verify

- [x] 4.1 `pnpm check` and `pnpm build` pass
