## ADDED Requirements

### Requirement: Transaction types
The system SHALL record transactions of type `income`, `expense` or `transfer`, each with a positive integer amount in minor units, a source account, a date, and an optional payee and note. Income and expense transactions SHALL reference a category. Transfers SHALL reference a destination account different from the source.

#### Scenario: Save an expense
- **WHEN** the user enters 32400 minor units, picks a category and an account, and saves
- **THEN** an `expense` transaction of 32400 is stored with that category and account

#### Scenario: Reject an invalid transfer
- **WHEN** the user saves a transfer whose destination equals its source
- **THEN** the system refuses to save and shows "Source and destination must differ"

#### Scenario: Reject a zero amount
- **WHEN** the user tries to save an amount of 0
- **THEN** the save action is disabled or refused

### Requirement: Money precision
The system MUST store and compute all amounts as integers in minor units, and SHALL parse user-entered amounts accepting both `.` and `,` as the decimal separator.

#### Scenario: Parse a localized amount
- **WHEN** the text "1.234,56" is parsed
- **THEN** the result is 123456 minor units

### Requirement: Keypad entry
The amount keypad SHALL append each digit as the lowest-order cent, provide `00` and delete keys, and show the amount with the fraction visually de-emphasized.

#### Scenario: Type an amount
- **WHEN** the user presses 3, 2, 4, 0, 0
- **THEN** the amount reads $324.00

### Requirement: Edit and delete
The system SHALL let the user open any transaction to edit every field or delete it after confirmation.

#### Scenario: Delete a transaction
- **WHEN** the user confirms deletion of a transaction
- **THEN** it disappears from lists and balances, reports and budgets no longer include it

### Requirement: Transaction list
The system SHALL list transactions newest first, grouped by day ("Today", "Yesterday", or a date), filterable by type and searchable by payee, note or category name.

#### Scenario: Filter by type
- **WHEN** the user selects the "Income" filter
- **THEN** only income transactions are listed
