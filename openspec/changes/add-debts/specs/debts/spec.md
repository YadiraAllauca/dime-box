## ADDED Requirements

### Requirement: Record a debt
The user SHALL be able to record money they owe with a lender name, the amount owed today (positive), a start date, and optionally a monthly payment, a payment day (1–28), a yearly interest rate and a note. The user SHALL be able to edit these terms and delete a debt; deleting SHALL keep its payments as plain expenses.

#### Scenario: Bank loan
- **WHEN** the user records "Bank" with $12,000 owed, $450 a month on day 5 and 12% a year
- **THEN** Debts lists "Bank" with $12,000 owed and its projected payoff date

### Requirement: Debt payments
The user SHALL be able to record a payment on a debt with an amount, an account and a date. A payment SHALL be saved as an expense in the "Debt payments" category, linked to the debt. With an interest rate, each payment SHALL first cover one month of interest on the balance before it, and the rest SHALL lower the amount owed. When the amount owed reaches zero the debt SHALL be marked paid off.

#### Scenario: Payment with interest
- **WHEN** $450 is paid on a $12,000 debt at 12% a year
- **THEN** $120 counts as interest, the amount owed becomes $11,670, and a $450 expense appears in "Debt payments"

#### Scenario: Last payment
- **WHEN** a payment covers the rest of what is owed
- **THEN** the debt shows as paid off

### Requirement: Automatic monthly payment
When a debt has a monthly payment, the user SHALL be able to have it recorded automatically each month on the payment day from a chosen account. The automatic payment SHALL stop once the debt is paid off.

#### Scenario: Schedule stops
- **WHEN** the automatic payment brings the amount owed to zero
- **THEN** the debt is paid off and no further payments are created

### Requirement: Debt overview
Each debt SHALL show the amount owed, what was paid and how much of it was interest, and, when it has a monthly payment, the payments left and the projected payoff month. If the monthly payment does not cover the monthly interest, it SHALL say so instead of a date. Wallet SHALL show the total owed on debts that are not paid off, linking to Debts.

#### Scenario: Payment too small
- **WHEN** a debt of $10,000 at 24% a year has a monthly payment of $150
- **THEN** the debt says the payment doesn't cover the interest
