## MODIFIED Requirements

### Requirement: Record a debt
The user SHALL be able to record money they owe with a lender name, the amount borrowed (positive), the day it was borrowed, and optionally a monthly payment, a payment day (1–28), a yearly interest rate and a note. Payments made from that day on SHALL count toward the debt, whatever their time of day. The user SHALL be able to edit these terms and delete a debt; deleting SHALL keep its payments as plain expenses.

#### Scenario: Bank loan
- **WHEN** the user records "Bank" with $12,000 borrowed, $450 a month on day 5 and 12% a year
- **THEN** Debts lists "Bank" with $12,000 owed and its projected payoff date

#### Scenario: Payment on the first day
- **WHEN** a payment is made at 9:00 on the day the money was borrowed
- **THEN** it lowers what is owed

## ADDED Requirements

### Requirement: Link existing payments
The user SHALL be able to pick one or more recorded expenses and link them to a debt as payments. Expenses already linked to a debt or a loan SHALL NOT be offered. Expenses that name the lender or are close to the monthly payment SHALL be listed first, and the list SHALL be searchable. Nothing SHALL be linked without the user picking it. Linking SHALL NOT create transactions or change the amount, account, category or date of the expense.

#### Scenario: Loan already being paid
- **WHEN** the user adds a $1,000 debt without interest and links three recorded $100 expenses
- **THEN** the debt shows $700 owed, and account balances and monthly spending stay the same

#### Scenario: Interest
- **WHEN** a recorded $100 expense is linked to a $1,000 debt at 12% a year
- **THEN** $10 counts as interest and $910 is owed

#### Scenario: See the result first
- **WHEN** the user selects expenses to link
- **THEN** the app says how much will be owed after linking them

### Requirement: Payments before the borrowed date
When a linked payment is older than the debt's borrowed date, the app SHALL move that date back to the day of the earliest linked payment, and SHALL say so before linking.

#### Scenario: Older payment
- **WHEN** a debt borrowed on 1 December gets a linked payment from 5 September
- **THEN** its borrowed date becomes 5 September and the payment lowers what is owed

### Requirement: Unlink a payment
The user SHALL be able to unlink a payment from its debt. The expense SHALL stay, and what is owed SHALL be worked out without it. A paid-off debt that owes money again SHALL be open again.

#### Scenario: Wrong expense
- **WHEN** the user unlinks an expense linked by mistake
- **THEN** the expense stays in the ledger and the debt no longer counts it
