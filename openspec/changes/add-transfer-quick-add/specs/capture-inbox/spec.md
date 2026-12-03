## MODIFIED Requirements

### Requirement: Quick add sheet
Tapping Expense, Income or Transfer on Home SHALL open a sheet with four options: type it (the keypad for that type), Photo, Screenshot and Voice. Photo, Screenshot and Voice SHALL behave like the corresponding shortcuts. The sheet SHALL close on Close, Back, or a tap outside it.

#### Scenario: Expense from a receipt
- **WHEN** the user taps Expense and then Photo
- **THEN** the camera opens, and the photo is read and saved as in the photo flow

#### Scenario: Transfer typed by hand
- **WHEN** the user taps Transfer and then "Type it"
- **THEN** the keypad opens in transfer mode with From and To accounts

#### Scenario: Transfer by voice
- **WHEN** the user taps Transfer, then Voice, and says "moved 100 from bank to savings"
- **THEN** it is read and saved as in the voice flow, as a transfer when both accounts are recognized
