## MODIFIED Requirements

### Requirement: Edit and delete
The system SHALL let the user open any transaction to edit every field or delete it after confirmation. Edits to an existing transaction SHALL be saved as they are made, with no save action; an amount is saved when the keypad is closed. A change that leaves the transaction incomplete or invalid SHALL NOT be saved.

#### Scenario: Edit saves itself
- **WHEN** the user opens a transaction and changes its note
- **THEN** the note is stored without pressing a save button

#### Scenario: Incomplete edit
- **WHEN** the user switches an expense to income and has not picked a category yet
- **THEN** the stored transaction stays unchanged until a category is picked

#### Scenario: Delete a transaction
- **WHEN** the user confirms deletion of a transaction
- **THEN** it disappears from lists and balances, reports and budgets no longer include it
