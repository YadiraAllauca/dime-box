## ADDED Requirements

### Requirement: Capture intake
The system SHALL accept captured text from pasting in the app and from the Android share sheet (Web Share Target at `/capture/share`). Every capture SHALL be validated (3 to 4000 characters) and stored in an inbox with its origin and time. Captured text MUST NOT become a transaction without user confirmation.

#### Scenario: Share from another app
- **WHEN** the user shares a bank SMS to Dime Box
- **THEN** the text appears in the review inbox as a pending item

### Requirement: Review and accept
Each inbox item SHALL show the original text and editable type, amount, category and account fields pre-filled from any suggestion. The user SHALL be able to save it as a transaction (marked `source: capture`), dismiss it, or request classification again.

#### Scenario: Accept a suggestion
- **WHEN** the user taps Save on a suggested item
- **THEN** a transaction is created with the reviewed values and the item leaves the inbox

### Requirement: Inbox visibility
The home screen SHALL show a count of items waiting for review and link to the inbox.

#### Scenario: Pending badge
- **WHEN** two items are waiting
- **THEN** the home screen inbox button shows "2"
