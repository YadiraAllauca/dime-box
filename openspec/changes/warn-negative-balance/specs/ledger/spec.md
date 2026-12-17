## ADDED Requirements

### Requirement: Overdraw warning
When the user enters an expense or a transfer by hand, in the transaction editor or the quick-add sheet, and it would leave the account the money leaves below zero, the system SHALL show a warning with the resulting balance, and the save action SHALL read "Save anyway". The warning SHALL apply to cash, bank, savings and wallet accounts only. The system SHALL NOT block the save. When an existing transaction is edited, the resulting balance SHALL leave out the transaction's stored values. Transactions created without a manual form (capture, e-mail, voice, recurring, CSV import) SHALL be saved with no warning.

#### Scenario: Expense above the cash balance
- **WHEN** "Cash" has 1000 and the user enters an expense of 2200 on it
- **THEN** the form says Cash would go to -12.00, the button reads "Save anyway", and saving records the expense

#### Scenario: Expense on a card
- **WHEN** a card account has -45000 and the user enters an expense of 2000 on it
- **THEN** no warning is shown

#### Scenario: Transfer out of a wallet
- **WHEN** a wallet has 500 and the user enters a transfer of 800 from it to "Cash"
- **THEN** the form says the wallet would go to -3.00, and nothing is said about "Cash"

#### Scenario: Editing an existing expense
- **WHEN** "Cash" has 1000 after an expense of 500, and the user changes that expense to 1200
- **THEN** no warning is shown, because Cash would be at 300

#### Scenario: Captured expense
- **WHEN** a captured expense of 2200 is saved automatically on "Cash", which has 1000
- **THEN** it is saved, and "Cash" is at -1200
