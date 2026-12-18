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

### Requirement: Delete an account
The system SHALL let the user delete an account permanently, unless it is the only account. When the account has transactions, the user SHALL choose between two options:
- move them to another account. A transfer between the two accounts becomes a self-transfer and SHALL be removed.
- delete them, including transfers to or from the account.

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

### Requirement: Account detail
Tapping an account SHALL open its detail. The detail SHALL show the balance and list every transaction on the account (expenses, income, and transfers in or out), grouped by day and filterable by type, with an action to edit the account.

#### Scenario: Card movements
- **WHEN** the user taps the Visa account
- **THEN** its expenses, income and transfers are listed, and "Edit" opens the account form


### Requirement: Wallet by purpose
The wallet screen SHALL lead with everything the user has: money to spend, saved and lent. What they owe (card balances below zero and open debts) SHALL be shown apart and MUST NOT be subtracted from that amount. Under it, three gauges SHALL show money to spend, money saved and money owed, each measured against everything they have. Accounts SHALL be listed by purpose, each group with its subtotal: to spend (cash, bank, wallet and other accounts), saved (savings accounts), owed (cards and a row that opens the debts) and lent (a row that opens the loans).

#### Scenario: Owing on a card
- **WHEN** the user has $3,420 to spend, $1,500 saved, $200 lent, a card that owes $420 and $650 of open debts
- **THEN** the wallet shows $5,120 as what they have and $1,070 as owed

#### Scenario: Hide balances in the wallet
- **WHEN** the user taps the eye on the wallet card
- **THEN** the gauges are removed, every amount on the screen is replaced by dots, and Home hides its balances too
