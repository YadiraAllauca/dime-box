## ADDED Requirements

### Requirement: Category budgets
The user SHALL be able to set one budget per expense category with a positive limit and a period of `monthly` or `yearly`, and remove it.

#### Scenario: Create a budget
- **WHEN** the user sets a monthly limit of $300 on Groceries
- **THEN** Groceries shows spent-of-limit for the current month

### Requirement: Budget status
For the current period the system SHALL show amount spent, amount left (or over), and a status: `ok` below 80% of the limit, `warning` from 80% to 100%, `over` above 100%. Budgets SHALL be ordered by how much of the limit is used.

#### Scenario: Over budget
- **WHEN** spending in the category exceeds the limit
- **THEN** the budget shows the over amount in the loss color and status `over`
