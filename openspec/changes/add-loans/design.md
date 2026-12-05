## Context

Balances are derived from transactions (`income`, `expense`, `transfer`). Reports already ignore transfers. Decisions taken with the owner: the expected return is given as a total or as a rate; repayments are free-form; lent money is a separate group that still counts in the total.

## Goals / Non-Goals

**Goals:** correct balances and reports with no special cases in the ledger; one screen to see what is out, for how long and what comes back.

**Non-Goals:** money borrowed from others, installment plans, compound interest, reminders, writing off a loan that will not be repaid (delete it or leave it overdue for now).

## Decisions

- **Lent money lives in one internal account** of a new kind `loan` ("Lent"), created the first time a loan is recorded. Lending is a *transfer* from the source account to it; a repayment is a *transfer* back for the part that returns the amount lent, plus an *income* for the part beyond it (category "Loan interest", created on demand). Because they are ordinary transactions tagged with `loanId`:
  - balances, the total and the transaction lists work unchanged;
  - reports stay right (transfers are excluded; only interest is income);
  - a loan's state is derived from its transactions, so there is no second ledger to keep in sync.
  Alternative considered: a separate loans ledger merged into balances. Rejected: every balance, list and report would need a second source.
- **`loans` table** (Dexie version 3) holds only the terms: person, principal, source account, lent date, due date, `expectedTotal` or `rateBps` + `ratePer`, note, `closedAt`. Version 3 also adds a `loanId` index on `transactions`.
- **Rate in basis points**, simple interest: `principal × bps × days / (10000 × 30 or 365)`, with BigInt for the product and half-up rounding, so no floats touch money.
- **Pure domain** `src/domain/loans.ts`: `loanInterest`, `loanStatus(loan, txs, now)`, `splitPayment`, `loansSummary`. `splitBalances` gains `lent`.
- **Hiding the internal account:** `useAccounts()` excludes kind `loan` unless asked; the capture pipeline filters it before building Claude's context; it can't be deleted and doesn't count as "the last account". Loan transactions open the loan (not the transaction editor) when tapped, and are titled with their note ("Lent to Juan").
- **Amount, account and date of a loan are fixed** after creation: they are the lending transfer. To correct them, delete the loan and add it again.
- **UI:** `/loans` (summary, list, new-loan form) and `/loans/:id` (status, projection, record payment, payments, edit terms, mark repaid, delete). Entry points: the Lent part of the Home capsule, a Lent section in Wallet, and Settings.

## Risks / Trade-offs

- Deleting the source account with "delete its transactions" removes the lending transfer → the loans made from that account are deleted with it. With "move", they follow to the other account.
- A rate loan with no return date grows every day → shown "as of today".

## Data leaving the device

None. Loans are not sent to Claude.
