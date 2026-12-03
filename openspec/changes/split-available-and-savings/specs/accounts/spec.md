## ADDED Requirements

### Requirement: Available and savings split
The system SHALL break the total balance into two figures. **Savings** SHALL be the sum of balances of non-archived accounts of kind `savings`. **Available** SHALL be the sum of balances of every other non-archived account, including credit cards. Available plus Savings SHALL equal the total balance. Home and Wallet SHALL show both figures next to the total; the Savings figure MAY be hidden when the user has no savings accounts. The Wallet account list SHALL group accounts under "Available" and "Savings" headings, each with its subtotal.

#### Scenario: Savings set aside
- **WHEN** the user has Cash 200.00, Bank 1,000.00 and a savings account "Trip" with 500.00
- **THEN** the total is 1,700.00, Available is 1,200.00 and Savings is 500.00

#### Scenario: Card debt lowers available money
- **WHEN** the user has Bank 1,000.00 and a credit card at -300.00
- **THEN** Available is 700.00

#### Scenario: Moving money to savings
- **WHEN** the user transfers 100.00 from Bank to "Trip"
- **THEN** Available decreases by 100.00, Savings increases by 100.00, and the total is unchanged

#### Scenario: No savings accounts
- **WHEN** no non-archived account has kind `savings`
- **THEN** Home shows only the total, and Wallet lists accounts without a Savings section
