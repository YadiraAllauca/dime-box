## ADDED Requirements

### Requirement: Plan lives in Budgets
"Plan next month with Claude" SHALL be asked for and reviewed in the Budgets view. The Goals view SHALL keep goals and the monthly picture, with a link to the plan.

#### Scenario: From goals
- **WHEN** the user taps "Set limits with Claude" in the Goals view
- **THEN** the Budgets view opens at the plan section

### Requirement: Sort before planning
When catch-all categories hold 10% or more of average monthly spending, the plan section SHALL say how much is unsorted and offer "Sort my Others" before asking for a plan. The user SHALL still be able to ask for the plan.

#### Scenario: Much unsorted spending
- **WHEN** spending averages $1,600 a month and $300 of it is in "Other Expense"
- **THEN** the plan section shows $300 unsorted with a button to sort it
