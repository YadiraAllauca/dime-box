# ledger Specification

## Purpose
Record income, expenses and transfers as exact integer amounts, and let the user browse, edit and delete them.
## Requirements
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

### Requirement: Transaction list
The system SHALL list transactions newest first, grouped by day ("Today", "Yesterday", or a date), filterable by type and searchable by payee, note or category name.

#### Scenario: Filter by type
- **WHEN** the user selects the "Income" filter
- **THEN** only income transactions are listed

### Requirement: Keypad calculator
The amount keypad SHALL support +, −, × and ÷ with the usual precedence. It SHALL show the expression and the live result. The operand after × or ÷ SHALL be a whole quantity. Results SHALL be computed in integer minor units, rounding quotients half away from zero to the minor unit. Division by zero SHALL leave the left side unchanged. A transaction SHALL only be saved with a result above zero.

#### Scenario: Split and add
- **WHEN** the user types 12.50 + 8.30 × 2
- **THEN** the amount shows $29.10 and Continue uses $29.10

#### Scenario: Divide a bill
- **WHEN** the user types 20.00 ÷ 3
- **THEN** the amount is $6.67

