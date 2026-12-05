## Why

The household pays off loans (a bank loan, money owed to a person) with a fixed amount every month, but the app only tracks money lent to others. There is no way to see what is still owed, how many payments are left, or when the debt ends.

## What Changes

- A Debts screen for money the owner owes: lender, amount owed today, start date, optional monthly payment and payment day, optional yearly interest rate, note.
- Payments are recorded from the debt (amount, account, date). Each payment is an expense in a "Debt payments" category, linked to the debt, so monthly spending and budgets include it.
- Optionally, the monthly payment is recorded automatically through a recurring schedule linked to the debt. The schedule stops when the debt is paid off.
- Each debt shows what is still owed, what was paid and how much of it was interest, payments left, and the projected payoff date at the current payment. A debt reaching zero is marked paid off.
- Wallet shows the total owed with a link to Debts; Settings links to Debts.
- Backups include debts and the links on transactions and schedules.

Plain web code only; no native (Capacitor) code. Recording money received from a new loan is out of scope: a debt starts from what is owed today.

## Capabilities

### New Capabilities

- `debts`: money owed, payments, interest and payoff projection.

### Modified Capabilities

- `data-backup`: backups include debts.

## Impact

- Data: `debts` table, `debtId` on transactions (indexed) and recurring schedules; Dexie version 5.
- Domain: `src/domain/debts.ts` (status and projection), tests.
- Repo: add/update/delete debt, record payment, schedule handling in `runRecurring`.
- UI: `src/features/debts/` (list, form, detail), Wallet card, Settings link, routes.
