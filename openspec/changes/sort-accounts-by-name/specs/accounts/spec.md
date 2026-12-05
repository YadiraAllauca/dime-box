## ADDED Requirements

### Requirement: Account order
Account lists and pickers SHALL show accounts in alphabetical order by name, ignoring case and accents and comparing numbers by value. A form that needs a starting account SHALL default to the oldest account, not to the first one in the list.

#### Scenario: Alphabetical list
- **WHEN** the accounts "Savings", "Bank 10", "cash" and "Bank 2" exist
- **THEN** they are listed as "Bank 2", "Bank 10", "cash", "Savings"

#### Scenario: Default account in a form
- **WHEN** "Cash" was created first and "Ahorro" later, and the user opens a new expense
- **THEN** the account starts as "Cash"
