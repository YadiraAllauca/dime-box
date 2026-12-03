## REMOVED Requirements

### Requirement: Budget names and detail
**Reason**: A budget belongs to one category, and a separate name was confusing.
**Migration**: Budgets show their category name. The detail is kept under "Budget detail".

## ADDED Requirements

### Requirement: Budget detail
Tapping a budget SHALL open its detail. The detail SHALL show its progress, let the user edit the limit and period or remove the budget, and list the expenses counted in the current period, with an option to list every expense in its category.

#### Scenario: See what was spent
- **WHEN** the user taps the Groceries budget
- **THEN** the grocery expenses of this month are listed, newest first
