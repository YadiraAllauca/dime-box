## ADDED Requirements

### Requirement: Budget names and detail
A budget SHALL have an optional name. When set, it is shown instead of the category name, alerts included. Tapping a budget SHALL open its detail. The detail SHALL show its progress, let the user edit the name, limit and period or remove the budget, and list the expenses counted in the current period, with an option to list every expense in its category.

#### Scenario: Rename
- **WHEN** the user renames the Groceries budget to "Super"
- **THEN** the budgets list and its alerts say "Super"

#### Scenario: See what was spent
- **WHEN** the user taps the Groceries budget
- **THEN** the grocery expenses of this month are listed, newest first
