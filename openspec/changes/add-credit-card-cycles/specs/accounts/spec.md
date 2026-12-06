## MODIFIED Requirements

### Requirement: Account management
The system SHALL let the user create and edit accounts with a name, kind (cash, bank, card, savings, wallet, other), starting balance (which MAY be negative), and optional last four card digits. Accounts of kind card SHALL also offer the card settings (closing day, due day, paying account, credit limit); other kinds SHALL NOT show them. Accounts SHALL be archivable; archived accounts are hidden from pickers but keep their history.

#### Scenario: First launch
- **WHEN** the app opens for the first time
- **THEN** a "Cash" account with a zero balance exists

#### Scenario: Archive an account
- **WHEN** the user archives an account
- **THEN** it no longer appears in account pickers, and its past transactions remain

#### Scenario: Card settings only on cards
- **WHEN** the user edits a bank account
- **THEN** no closing day, due day, paying account or credit limit is offered

### Requirement: Account detail
Tapping an account SHALL open its detail. The detail SHALL show the balance and list every transaction on the account (expenses, income, and transfers in or out), grouped by day and filterable by type, with an action to edit the account. For a card with a closing and a due day, the detail SHALL also show the amount due with its due date, a Pay action, and the cycle spending view.

#### Scenario: Card movements
- **WHEN** the user taps the Visa account
- **THEN** its expenses, income and transfers are listed, and "Edit" opens the account form

#### Scenario: Card with a cycle
- **WHEN** the user taps a Visa that closes on day 15 with $320 due
- **THEN** the detail shows $320 due with its date and a Pay action above the movements
