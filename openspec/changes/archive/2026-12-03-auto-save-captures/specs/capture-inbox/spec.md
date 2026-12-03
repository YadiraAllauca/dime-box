## MODIFIED Requirements

### Requirement: Capture intake
The system SHALL accept captured text from pasting in the app and from the Android share sheet (Web Share Target at `/capture/share`). Every capture SHALL be validated (3 to 4000 characters) and stored with its origin and time. Whether a capture becomes a transaction without review is governed by the auto-save rules.

#### Scenario: Share from another app
- **WHEN** the user shares a bank SMS to Dime Box
- **THEN** the text is stored as a capture and classified if an API key is set

### Requirement: Review and accept
Captures that are not handled automatically SHALL show the original text and editable type, amount, category and account fields pre-filled from any suggestion. The user SHALL be able to save one as a transaction (marked `source: capture`), dismiss it, or request classification again.

#### Scenario: Accept a suggestion
- **WHEN** the user taps Save on a suggested item
- **THEN** a transaction is created with the reviewed values and the item leaves the inbox

## ADDED Requirements

### Requirement: Automatic saving
When "Save captured transactions automatically" is on (the default), a classified capture SHALL be saved as a transaction without review if it is an income or expense, the amount is above zero, a valid category was identified, and confidence is at least 0.8. The account SHALL be the one identified in the text, otherwise the default capture account, otherwise the first active account. Captures classified as not a transaction with confidence of at least 0.9 SHALL be dismissed automatically. All other captures SHALL wait for review.

#### Scenario: Confident card payment
- **WHEN** "You paid $24.99 at Megogo with card ending 7024" is classified as an expense in Subscriptions with confidence 0.95
- **THEN** a $24.99 transaction is saved on the card ending 7024 and nothing waits in the inbox

#### Scenario: Unclear message
- **WHEN** a message is classified with confidence 0.6
- **THEN** it stays in the inbox for review

#### Scenario: Setting off
- **WHEN** automatic saving is off
- **THEN** every classified capture waits for review

### Requirement: Undo automatic actions
The inbox SHALL list captures saved or ignored automatically in the last 7 days. Undo on a saved one SHALL delete its transaction and return the capture to review. Restore on an ignored one SHALL return it to review. Transactions created from captures SHALL show a marker in transaction lists.

#### Scenario: Undo
- **WHEN** the user taps Undo on an automatically added capture
- **THEN** the transaction is deleted and the capture appears under items to review
