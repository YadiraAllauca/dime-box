## ADDED Requirements

### Requirement: Hide balances on Home
Home SHALL offer a control to hide and show the balance amounts (total, Available and Savings) and the month summary (Income, Expenses and Left). While hidden, the balance amounts SHALL be replaced by a mask and the month summary SHALL NOT be shown. The choice SHALL be remembered on the device and SHALL NOT be included in backups. Transaction amounts are not affected.

#### Scenario: Hide
- **WHEN** the user taps the eye next to "Total balance"
- **THEN** the total, Available and Savings show "••••" instead of amounts

#### Scenario: Remembered
- **WHEN** balances are hidden and the app is closed and opened again
- **THEN** they are still hidden
