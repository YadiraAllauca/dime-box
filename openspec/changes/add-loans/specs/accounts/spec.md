## ADDED Requirements

### Requirement: Lent money in the balance split
Money currently lent out (the amount lent minus what has returned) SHALL form a third group, **Lent**, next to Available and Savings. It SHALL NOT be part of Available, and SHALL count in the total balance: Available plus Savings plus Lent equals the total. Home and Wallet SHALL show the Lent figure when it is not zero, and it SHALL open the Loans screen. The internal account that holds lent money SHALL NOT be offered in account pickers, to the AI, or for editing or deletion.

#### Scenario: Lending moves money between groups
- **WHEN** the user lends 500.00 from "Bank"
- **THEN** Available decreases by 500.00, Lent increases by 500.00, and the total is unchanged

#### Scenario: Interest grows the total
- **WHEN** a 500.00 loan is repaid with 550.00
- **THEN** Lent is 0.00 and the total is 50.00 higher than before the loan
