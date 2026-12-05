# capture-inbox Specification

## Purpose
Collect money-related text from outside the app and hold it for review before it becomes a transaction.
## Requirements
### Requirement: Capture intake
The system SHALL accept captured text from the Android share sheet and from voice entry. The share sheet uses the Web Share Target at `/capture/share` with `POST multipart/form-data`. The system SHALL also accept up to 10 images shared the same way; each one is processed as a screenshot capture. Every text capture SHALL be validated (3 to 4000 characters) and stored with its origin and time. Whether a capture becomes a transaction without review is governed by the auto-save rules.

#### Scenario: Share from another app
- **WHEN** the user shares a bank SMS to Dime Box
- **THEN** the text is stored as a capture and classified if an API key is set

#### Scenario: Share screenshots from the gallery
- **WHEN** the user selects two screenshots in the gallery and shares them to Dime Box
- **THEN** both are read as screenshot captures, and the stashed files are removed

### Requirement: Review and accept
Captures that are not handled automatically SHALL show the original text and editable type, amount, category and account fields pre-filled from any suggestion. The user SHALL be able to save one as a transaction (marked `source: capture`), dismiss it, or request classification again.

#### Scenario: Accept a suggestion
- **WHEN** the user taps Save on a suggested item
- **THEN** a transaction is created with the reviewed values and the item leaves the inbox

### Requirement: Inbox visibility
The home screen SHALL show a count of items waiting for review and link to the inbox. The inbox SHALL only review captures; it SHALL NOT offer a way to add text or images. New captures come from the share sheet, voice, screenshots and photos.

#### Scenario: Pending badge
- **WHEN** two items are waiting
- **THEN** the home screen inbox button shows "2"

#### Scenario: Review only
- **WHEN** the user opens the inbox
- **THEN** it lists what needs review and what was handled automatically, with no field to paste text or add a screenshot

### Requirement: Automatic saving
When "Save captured transactions automatically" is on (the default), a classified capture SHALL be saved as a transaction without review if all of these hold:
- confidence is at least 0.8;
- the amount is above zero;
- no transaction with the same type and amount exists within one day of its date;
- for an income or expense, a category is available: the identified one, otherwise the active "Other" category of that kind;
- for a transfer, both the source and destination accounts were identified, exist, and differ.

The account of an income or expense SHALL be the one identified in the text, otherwise the default capture account chosen in Settings, otherwise the oldest active cash account, otherwise the oldest active account. Captures with no transaction found SHALL be dismissed automatically. All other captures SHALL wait for review. When one capture contains several transactions, each SHALL become its own capture and be decided separately.

#### Scenario: Confident card payment
- **WHEN** "You paid $24.99 at Megogo with card ending 7024" is classified as an expense in Subscriptions with confidence 0.95
- **THEN** a $24.99 transaction is saved on the card ending 7024 and nothing waits in the inbox

#### Scenario: No category identified
- **WHEN** an expense of 40 is classified with confidence 0.9 but no category
- **THEN** it is saved in "Other Expense"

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

#### Scenario: No account named, no default chosen
- **WHEN** "taxi 12" is classified with no account, no default capture account is set, and the user has Cash, Visa and Savings
- **THEN** it is saved on Cash

### Requirement: Undo automatic actions
The inbox SHALL list captures saved or ignored automatically in the last 7 days. Undo on a saved one SHALL delete its transaction and return the capture to review. Restore on an ignored one SHALL return it to review. Transactions created from captures SHALL show a marker in transaction lists.

#### Scenario: Undo
- **WHEN** the user taps Undo on an automatically added capture
- **THEN** the transaction is deleted and the capture appears under items to review

### Requirement: Screenshot intake
The app SHALL accept an image, either picked from the device or pasted on the screenshot screen. The image SHALL be downscaled on the device and stored on the capture until extraction succeeds. Every transaction found in it SHALL become its own capture and follow the automatic saving rules.

#### Scenario: Bank movement list
- **WHEN** the user adds a screenshot showing three card payments
- **THEN** three captures are created, and the confident ones are saved automatically

### Requirement: Voice entry
The app SHALL offer a voice entry screen. It SHALL listen in the chosen language (Spanish or English, remembered between uses; by default the phone's language), show the transcript, and send it through the capture pipeline. It SHALL show every resulting transaction, with Undo for each one and for all of them. Without speech recognition support, it SHALL offer a text box instead.

#### Scenario: Spoken expenses
- **WHEN** the user says "spent 25 on lunch and 10 on a taxi"
- **THEN** two expenses are saved and both are shown with Undo

#### Scenario: Switch language
- **WHEN** a user whose phone is set to Spanish (Peru) taps EN
- **THEN** recognition restarts in English, and EN is still selected the next time the screen opens

### Requirement: Direct screenshot entry
Home SHALL offer a button that opens the image picker directly. After an image is picked, the app SHALL show every transaction found in it, with Edit and Undo for each and Undo all. The "Add screenshot" shortcut SHALL open a screen with a single pick button, which also accepts a pasted image.

#### Scenario: From Home
- **WHEN** the user taps the screenshot button on Home and picks a bank screenshot
- **THEN** the result screen lists the saved transactions with Undo

### Requirement: Camera photos
Home and the image screen SHALL offer "Take a photo", which opens the camera directly. A photo SHALL be processed like a screenshot, with origin `photo`, and the result screen SHALL show the transactions found, with Undo.

#### Scenario: Photo of a receipt
- **WHEN** the user takes a photo of a supermarket receipt totalling 86.40
- **THEN** one expense of 86.40 is recorded and shown with Undo

### Requirement: In-app camera
The app SHALL offer a camera screen that starts the rear camera as soon as it opens, without an extra tap, and records the frame when the shutter button is pressed. That frame SHALL be processed as a photo capture, and the result screen SHALL follow. When camera access is unavailable, the screen SHALL offer the system camera through a button instead.

#### Scenario: From the shortcut
- **WHEN** the user picks "Take a photo" from the app icon menu
- **THEN** the camera viewfinder is already showing, and one tap on the shutter records the receipt

### Requirement: Quick add sheet
Tapping Expense or Income on Home SHALL open a sheet with four options: type it (the keypad for that type), Photo, Screenshot and Voice. Photo, Screenshot and Voice SHALL behave like the corresponding shortcuts. The sheet SHALL close on Close, Back, or a tap outside it.

#### Scenario: Expense from a receipt
- **WHEN** the user taps Expense and then Photo
- **THEN** the camera opens, and the photo is read and saved as in the photo flow

