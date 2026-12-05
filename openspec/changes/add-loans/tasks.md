## 1. Domain

- [x] 1.1 `Loan` type, `loan` account kind, `loanId` on `Transaction`
- [x] 1.2 `src/domain/loans.ts`: `loanInterest`, `splitPayment`, `loanStatus`, `loansSummary`
- [x] 1.3 `splitBalances` with the Lent group
- [x] 1.4 Tests: interest (month/year, rounding, big amounts), split of a payment, status (active, overdue, repaid, closed, open-ended rate), summary, balance split

## 2. Persistence

- [x] 2.1 Dexie version 3 (`loans`, `loanId` index) with a migration test
- [x] 2.2 Repo: `addLoan`, `updateLoan`, `addLoanPayment`, `closeLoan`/`reopenLoan`, `deleteLoan`; account deletion; internal account protected; tests
- [x] 2.3 Backup: loans, `loan` kind, `loanId`; old backups still import; round-trip test
- [x] 2.4 Hide the internal account from pickers and from the capture pipeline

## 3. UI

- [x] 3.1 Loans screen: summary, list, new loan form
- [x] 3.2 Loan detail: status, projection, record payment, payments, edit terms, mark repaid, delete
- [x] 3.3 Lent in the Home capsule and in Wallet; Settings link; loan rows in transaction lists

## 4. Verify

- [x] 4.1 `pnpm check` and `pnpm build` pass
