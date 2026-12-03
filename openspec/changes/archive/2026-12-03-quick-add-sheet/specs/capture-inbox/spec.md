## REMOVED Requirements

### Requirement: Quick fill from the entry screen
**Reason**: The user wants these options to open from the Home Expense and Income buttons.
**Migration**: Use the quick add sheet on Home.

## ADDED Requirements

### Requirement: Quick add sheet
Tapping Expense or Income on Home SHALL open a sheet with four options: type it (the keypad for that type), Photo, Screenshot and Voice. Photo, Screenshot and Voice SHALL behave like the corresponding shortcuts. The sheet SHALL close on Close, Back, or a tap outside it.

#### Scenario: Expense from a receipt
- **WHEN** the user taps Expense and then Photo
- **THEN** the camera opens, and the photo is read and saved as in the photo flow
