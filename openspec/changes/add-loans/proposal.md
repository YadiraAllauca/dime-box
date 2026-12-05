## Why

The owner sometimes lends money and expects it back, sometimes with interest. Today a loan can only be recorded as an expense (which is wrong: the money is still theirs) and there is no way to see how much is lent out, for how long, or what is expected back.

## What Changes

- A Loans screen to record money lent to someone: person, amount, account it left from, date, an optional expected return date, and what is expected back, given either as a total amount or as an interest rate (% per month or per year).
- Repayments are recorded as they arrive, in one or several payments. Each loan shows what was lent, what came back, what is still owed, how long the money has been out, whether it is overdue, and the projected total and gain.
- Lent money leaves Available and appears as a third group, "Lent", next to Available and Savings. It still counts in the total balance.
- Lending and repayment of the amount lent are not expenses or income. Only the interest received counts as income.
- Backups include loans.

Plain web code only; no native (Capacitor) code. No reminders in this change. Money the owner borrows from others is out of scope.

## Capabilities

### New Capabilities

- `loans`: money lent to others, its repayments, interest and projection.

### Modified Capabilities

- `accounts`: the balance split gains a "Lent" group.
- `data-backup`: backups include loans.

## Impact

- `src/domain/loans.ts` (new, pure, tested), `src/domain/ledger.ts` (`splitBalances`), `src/domain/types.ts`.
- `src/db/db.ts`: Dexie version 3 (`loans` table, `loanId` index on transactions) with a migration test.
- `src/db/repo.ts`, `src/db/backup.ts`, `src/db/hooks.ts`.
- New `src/features/loans/`; Home, Wallet, Settings, `TransactionRow`, router.
- AI capture is unchanged; the internal "Lent" account is never offered to Claude or in account pickers.
