## MODIFIED Requirements

### Requirement: Automatic saving
When "Save captured transactions automatically" is on (the default), a classified capture SHALL be saved as a transaction without review if all of these hold:
- confidence is at least 0.8;
- the amount is above zero;
- no transaction with the same type and amount exists within one day of its date;
- for an income or expense, a valid category was identified;
- for a transfer, both the source and destination accounts were identified, exist, and differ.

The account of an income or expense SHALL be the one identified in the text, otherwise the default capture account, otherwise the first active account. Captures with no transaction found SHALL be dismissed automatically. All other captures SHALL wait for review. When one capture contains several transactions, each SHALL become its own capture and be decided separately.

#### Scenario: Confident card payment
- **WHEN** "You paid $24.99 at Megogo with card ending 7024" is classified as an expense in Subscriptions with confidence 0.95
- **THEN** a $24.99 transaction is saved on the card ending 7024 and nothing waits in the inbox

#### Scenario: Several at once
- **WHEN** a dictated sentence contains a lunch on the visa, a taxi in cash, and a salary
- **THEN** three transactions are saved, each on its own account

#### Scenario: Transfer between own accounts
- **WHEN** "moved 100 from the visa to savings" is classified with both accounts and confidence 0.9
- **THEN** a transfer of 100 is saved from the visa to savings

#### Scenario: Unclear message
- **WHEN** a message is classified with confidence 0.6
- **THEN** it stays in the inbox for review

#### Scenario: Possible duplicate
- **WHEN** a screenshot shows a $24.99 expense that was already recorded the same day
- **THEN** it waits for review marked "Possible duplicate"

#### Scenario: Setting off
- **WHEN** automatic saving is off
- **THEN** every classified capture waits for review

### Requirement: Voice entry
The app SHALL offer a voice entry screen. It SHALL listen in the chosen language (Spanish or English, remembered between uses; by default the phone's language), show the transcript, and send it through the capture pipeline. It SHALL show every resulting transaction, with Undo for each one and for all of them. Without speech recognition support, it SHALL offer a text box instead.

#### Scenario: Spoken expenses
- **WHEN** the user says "spent 25 on lunch and 10 on a taxi"
- **THEN** two expenses are saved and both are shown with Undo

#### Scenario: Switch language
- **WHEN** a user whose phone is set to Spanish (Peru) taps EN
- **THEN** recognition restarts in English, and EN is still selected the next time the screen opens
