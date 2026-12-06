## ADDED Requirements

### Requirement: Transfers between own accounts
When automatic saving is on, a classified capture that is one side of a transfer between the user's own accounts SHALL NOT create a second transaction. Two movements match when their amounts are equal and their dates are within one day. The rules, in order:

- An income whose text names account A SHALL be ignored when a transfer into A matches; an expense naming A SHALL be ignored when a transfer out of A matches. The capture SHALL be listed as ignored with the note "Already recorded as a transfer".
- An income or expense that names no account SHALL wait for review marked "Possibly part of a transfer" when any transfer matches.
- An income naming account A SHALL be merged with a matching expense on a different account of the same currency, and an expense naming A with a matching income, when that transaction came from a capture and is not tied to a debt, loan, schedule or temporary budget. The existing transaction SHALL become a transfer from the expense's account to the income's account, and both captures SHALL point to it.
- A transfer naming both accounts SHALL be ignored when the same transfer matches, and SHALL convert a matching captured expense on its source account, or income on its destination account, into that transfer.

Transactions entered by hand SHALL never be converted. Captures SHALL be decided one at a time, so two sides processed together still match.

#### Scenario: Both banks notify
- **WHEN** "You sent $100.00 from account 1234" is saved as an expense on Checking, and "You received $100.00 in account 5678" is then classified as an income on Savings
- **THEN** there is one transfer of 100 from Checking to Savings, no expense and no income

#### Scenario: Transfer already recorded
- **WHEN** a transfer of 100 from Checking to Savings exists and "You received $100.00 in account 5678" is classified as an income on Savings
- **THEN** no transaction is created and the capture is listed as ignored with "Already recorded as a transfer"

#### Scenario: Second text names both accounts
- **WHEN** an expense of 100 on Checking was captured and a later text is classified as a transfer of 100 from Checking to Savings
- **THEN** the expense becomes that transfer

#### Scenario: Manual entry is left alone
- **WHEN** the user typed an expense of 100 on Checking by hand and an income of 100 on Savings is captured
- **THEN** the income is saved and the expense is unchanged

#### Scenario: Different amounts
- **WHEN** an expense of 100.40 on Checking was captured and an income of 100 on Savings arrives
- **THEN** both are kept as they are

## MODIFIED Requirements

### Requirement: Undo automatic actions
The inbox SHALL list captures saved or ignored automatically in the last 7 days. Undo on a saved one SHALL delete its transaction and return to review every capture linked to that transaction, so undoing either side of a merged transfer returns both sides. Restore on an ignored one SHALL return it to review. Transactions created from captures SHALL show a marker in transaction lists.

#### Scenario: Undo
- **WHEN** the user taps Undo on an automatically added capture
- **THEN** the transaction is deleted and the capture appears under items to review

#### Scenario: Undo a merged transfer
- **WHEN** the user taps Undo on a capture that was merged into a transfer
- **THEN** the transfer is deleted and both captures appear under items to review
