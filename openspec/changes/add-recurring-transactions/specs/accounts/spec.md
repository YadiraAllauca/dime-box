## MODIFIED Requirements

### Requirement: Delete an account
The system SHALL let the user delete an account permanently, unless it is the only account. When the account has transactions, the user SHALL choose between two options:
- move them to another account. A transfer between the two accounts becomes a self-transfer and SHALL be removed.
- delete them, including transfers to or from the account.

Recurring schedules on the account SHALL follow the same choice: moved to the other account (a recurring transfer between the two accounts is removed), or deleted.

The deletion SHALL be atomic. A default capture account pointing to the deleted account SHALL be cleared.

#### Scenario: Move history to another account
- **WHEN** the user deletes "Old Visa" (12 transactions) and moves them to "Visa"
- **THEN** "Old Visa" is gone, the 12 transactions belong to "Visa", and a transfer between the two is removed

#### Scenario: Delete with history
- **WHEN** the user deletes an account and chooses to delete its transactions
- **THEN** the account and every transaction to or from it are removed

#### Scenario: Last account
- **WHEN** only one account exists
- **THEN** it can't be deleted, and the app says to add another account first

#### Scenario: Schedule on a deleted account
- **WHEN** the user deletes an account that has a monthly schedule and chooses to delete its transactions
- **THEN** the schedule is removed too
