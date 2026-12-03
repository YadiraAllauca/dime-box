## REMOVED Requirements

### Requirement: Batch intake
**Reason**: MacroDroid setup on each phone was too much friction; replaced by voice and screenshot intake.
**Migration**: Remove the MacroDroid macros. Use voice entry or screenshots instead.

## MODIFIED Requirements

### Requirement: Automatic saving
When "Save captured transactions automatically" is on (the default), a classified capture SHALL be saved as a transaction without review if all of these hold:
- it is an income or expense;
- the amount is above zero;
- a valid category was identified;
- confidence is at least 0.8;
- no transaction with the same type and amount exists within one day of its date.

The account SHALL be the one identified in the text, otherwise the default capture account, otherwise the first active account. Captures classified as not a transaction with confidence of at least 0.9 SHALL be dismissed automatically. All other captures SHALL wait for review.

#### Scenario: Confident card payment
- **WHEN** "You paid $24.99 at Megogo with card ending 7024" is classified as an expense in Subscriptions with confidence 0.95
- **THEN** a $24.99 transaction is saved on the card ending 7024 and nothing waits in the inbox

#### Scenario: Unclear message
- **WHEN** a message is classified with confidence 0.6
- **THEN** it stays in the inbox for review

#### Scenario: Possible duplicate
- **WHEN** a screenshot shows a $24.99 expense that was already recorded the same day
- **THEN** it waits for review marked "Possible duplicate"

#### Scenario: Setting off
- **WHEN** automatic saving is off
- **THEN** every classified capture waits for review

## ADDED Requirements

### Requirement: Screenshot intake
The inbox SHALL accept an image, either picked from the device or pasted. The image SHALL be downscaled on the device and stored on the capture until extraction succeeds. Every transaction found in it SHALL become its own capture and follow the automatic saving rules.

#### Scenario: Bank movement list
- **WHEN** the user adds a screenshot showing three card payments
- **THEN** three captures are created, and the confident ones are saved automatically

### Requirement: Voice entry
The app SHALL offer a voice entry screen that listens in the phone's language, shows the transcript, sends it through the capture pipeline, and shows the outcome with Undo for an automatic save. Without speech recognition support, it SHALL offer a text box instead.

#### Scenario: Spoken expense
- **WHEN** the user says "spent 25 on lunch with the visa"
- **THEN** a $25.00 expense is saved and shown with Undo
