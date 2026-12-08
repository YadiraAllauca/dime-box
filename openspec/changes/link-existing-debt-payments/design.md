## Approaches considered

- **Pick several from the debt (chosen).** One pass links every old payment, and the user decides which ones belong.
- **Link automatically by lender or amount.** Less tapping, but it can take expenses that are not payments of this loan.
- **Pick the debt on each expense.** Slow with many payments.

## Decisions

- **The balance is the amount borrowed.** The form labels become "Amount borrowed" and "Borrowed on". `Debt.balance` and `Debt.startDate` keep their meaning (amount owed on that day), so stored debts and backups need no change.
- **Candidates** are expenses with no `debtId` and no `loanId`. An expense that names the lender (payee or note, ignoring case and accents) or whose amount is within 10% of the monthly payment ranks first; matching both ranks highest. Ties go newest first. Nothing is selected in advance.
- **Start date by day.** `startDate` is stored at noon, while expenses carry their own time. Payments now count from the start of that day, so one made that morning is not dropped.
- **Earlier payments move the start date** to noon of the earliest linked payment's day. Unlinking does not move it forward again; the user can edit it.
- **Preview.** The form runs `debtStatus` with the selected expenses added and shows the resulting amount owed, plus the new borrowed date when it moves. `linkEffect` is shared by the preview and the repository so they cannot disagree.
- **Atomic.** Linking runs in one Dexie transaction and rejects the whole selection if any expense is gone, is not an expense, or belongs to another debt or loan.
- **Paid off state** is refreshed after linking and unlinking, as for any other payment. Reaching zero also removes the automatic payment, which is existing behavior.
- **Unlink** lives on the transaction screen, which is where tapping a payment already leads.

## Data leaving the device

None.
