## Decisions

- **Payments are expenses.** From the household's monthly view, a debt payment is money that leaves every month and has to fit in the budget. Recording it as an expense in "Debt payments" (created on first use, like "Loan interest") makes it count in reports, budgets and the goals analysis without new rules. The debt keeps its own balance from the linked payments.
- **No liability account.** Debts start from what is owed today, so there is no money to move into an account. The total owed is shown next to the balances, not subtracted from them.
- **Interest.** Optional yearly rate in basis points. Each payment first covers one month of interest on the balance before it (`round(balance × rate / 12)`), the rest lowers the balance. This matches fixed-installment bank loans closely enough to plan with; the user can correct the amount owed at any time by editing the debt.
- **Projection.** From the outstanding balance, the monthly payment and the rate, simulate month by month (cap 600 months) to get payments left, interest still to pay and the payoff month. If the payment does not cover the monthly interest, the projection says the debt never ends at this payment.
- **Automatic payments** reuse `Recurring` with a new `debtId`, so `runRecurring` creates the expense with the link. After it runs, any debt whose balance reached zero is marked paid off and its schedule removed. Paying off manually does the same.
- **Migration.** Dexie `version(5)`: `debts: 'id'`, `debtId` index on transactions. Optional fields, no data change. Migration test.

## Data leaving the device

None.
