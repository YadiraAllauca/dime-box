## MODIFIED Requirements

### Requirement: Account management
The system SHALL let the user create and edit accounts with a name, kind (cash, bank, card, savings, wallet, other), starting balance, and optional last four card digits. The starting balance MAY be negative only for card and other accounts; the account form SHALL reject a negative starting balance for cash, bank, savings and wallet accounts. Accounts SHALL be archivable; archived accounts are hidden from pickers but keep their history.

#### Scenario: First launch
- **WHEN** the app opens for the first time
- **THEN** a "Cash" account with a zero balance exists

#### Scenario: Archive an account
- **WHEN** the user archives an account
- **THEN** it no longer appears in account pickers, and its past transactions remain

#### Scenario: Negative starting balance on a wallet
- **WHEN** the user saves a wallet account with a starting balance of -5000
- **THEN** the account is not saved, and the form says this kind of account can't start below zero

#### Scenario: Negative starting balance on a card
- **WHEN** the user saves a card account with a starting balance of -5000
- **THEN** the account is saved

## ADDED Requirements

### Requirement: Check a negative balance
A cash, bank, savings or wallet account whose balance is below zero SHALL be marked "Check balance" in the accounts list and in its detail. Card and other accounts SHALL never be marked. The detail SHALL offer a "Set balance" action: the user enters the real balance, zero or more, and the system SHALL change the account's starting balance by the difference, so the balance equals the amount entered. No transaction SHALL be created.

#### Scenario: Cash below zero
- **WHEN** the "Cash" account has a balance of -1200
- **THEN** it is marked "Check balance" in the accounts list and in its detail

#### Scenario: Card below zero
- **WHEN** a card account has a balance of -45000
- **THEN** it is not marked

#### Scenario: Set the real balance
- **WHEN** "Cash" has a starting balance of 0 and a balance of -1200, and the user sets the balance to 3000
- **THEN** its starting balance is 4200, its balance is 3000, no transaction was added, and the mark is gone
