## ADDED Requirements

### Requirement: Record a loan
The user SHALL be able to record money lent to a person with: name, amount above zero, the account it leaves from, the date, an optional expected return date, an optional note, and the expected return, given as exactly one of: a total amount to get back (not less than the amount lent), or a simple interest rate in percent per month or per year. Recording a loan SHALL lower the balance of the source account by the amount lent and SHALL NOT count as an expense. The person, expected return date, expected return and note SHALL be editable later; the amount, account and date SHALL NOT.

#### Scenario: Lend with a total
- **WHEN** the user lends 500.00 from "Bank" to "Juan", expecting 550.00 back on 5 March
- **THEN** "Bank" decreases by 500.00, the month's expenses do not change, and the loan shows 550.00 expected with a 50.00 gain

#### Scenario: Lend with a rate
- **WHEN** the user lends 1,000.00 at 5% per month, to be returned in 3 months (90 days)
- **THEN** the loan shows 1,150.00 expected

#### Scenario: Expected total below the amount lent
- **WHEN** the user enters 500.00 lent and 400.00 expected back
- **THEN** nothing is saved and the app asks for an expected amount of at least 500.00

### Requirement: Record repayments
The user SHALL be able to record any number of repayments on a loan, each with an amount, the account it arrives in and a date. A repayment SHALL first return the amount lent that is still outstanding; anything beyond it SHALL be recorded as interest income. Repayment of the amount lent SHALL NOT count as income. A repayment SHALL be deletable.

#### Scenario: Partial repayment
- **WHEN** Juan pays back 200.00 of a 500.00 loan into "Bank"
- **THEN** "Bank" increases by 200.00, 300.00 of the amount lent is still out, and the month's income does not change

#### Scenario: Final payment with interest
- **WHEN** 300.00 of the amount lent is still out and Juan pays 350.00
- **THEN** 300.00 returns the amount lent and 50.00 is recorded as income

### Requirement: Loan status and projection
Each loan SHALL show: the amount lent, the amount received, what is still expected, the days the money has been out, the expected return date with the days left or overdue, and the projected total and gain (amount and percent). With a rate, interest SHALL be simple interest on the amount lent, accrued per day (a month counts as 30 days, a year as 365) until the expected return date, or until today when there is none, computed in integer minor units and rounded half up. A loan SHALL be repaid when the amount received reaches the expected total, or when the user marks it repaid, which is allowed only once the amount lent has fully returned. A loan past its expected return date and not repaid SHALL be shown as overdue. The Loans screen SHALL show totals for money currently lent out, the amount still expected back and the expected gain, and SHALL list active loans by expected return date.

#### Scenario: Overdue
- **WHEN** a loan's expected return date was 10 days ago and it is not repaid
- **THEN** it is shown as 10 days overdue

#### Scenario: Accept less interest
- **WHEN** 500.00 was lent expecting 550.00, 520.00 was received, and the user marks the loan repaid
- **THEN** the loan is repaid with a 20.00 gain

#### Scenario: Open-ended rate
- **WHEN** 1,000.00 was lent 60 days ago at 5% per month with no return date
- **THEN** the loan shows 1,100.00 expected as of today

### Requirement: Delete a loan
The user SHALL be able to delete a loan. Deleting SHALL remove the loan and all its movements, restoring the balances as if it had not been lent.

#### Scenario: Entered by mistake
- **WHEN** the user deletes a 500.00 loan with no repayments
- **THEN** the source account gets the 500.00 back and the loan is gone
