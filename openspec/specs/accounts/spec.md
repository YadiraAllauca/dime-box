# accounts Specification

## Purpose
Model the places money lives (cash, bank, cards, wallets) and derive their balances from transactions.

## Requirements
### Requirement: Account management
The system SHALL let the user create and edit accounts with a name, kind (cash, bank, card, savings, wallet, other), starting balance (which MAY be negative), and optional last four card digits. Accounts SHALL be archivable; archived accounts are hidden from pickers but keep their history.

#### Scenario: First launch
- **WHEN** the app opens for the first time
- **THEN** a "Cash" account with a zero balance exists

#### Scenario: Archive an account
- **WHEN** the user archives an account
- **THEN** it no longer appears in account pickers, and its past transactions remain

### Requirement: Live balances
An account balance SHALL equal its starting balance plus incomes, minus expenses, minus outgoing transfers, plus incoming transfers. The total balance SHALL be the sum of non-archived account balances.

#### Scenario: Transfer between accounts
- **WHEN** 10000 is transferred from account A to account B
- **THEN** A's balance decreases by 10000, B's increases by 10000, and the total is unchanged

