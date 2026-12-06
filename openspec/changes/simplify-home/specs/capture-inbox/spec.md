## MODIFIED Requirements

### Requirement: Quick add sheet
Tapping the Add button in the bottom tab bar SHALL open a sheet with four options: type it (the keypad, starting on Expense, where the type can be switched to Income or Transfer), Photo, Screenshot and Voice. Photo, Screenshot and Voice SHALL behave like the corresponding shortcuts. The sheet SHALL close on Close, Back, or a tap outside it.

#### Scenario: Expense from a receipt
- **WHEN** the user taps Add and then Photo
- **THEN** the camera opens, and the photo is read and saved as in the photo flow

#### Scenario: Transfer typed by hand
- **WHEN** the user taps Add, then "Type it", and switches the type to Transfer
- **THEN** the keypad is in transfer mode with From and To accounts

#### Scenario: Add from another tab
- **WHEN** the user is on Reports and taps Add
- **THEN** the quick add sheet opens
