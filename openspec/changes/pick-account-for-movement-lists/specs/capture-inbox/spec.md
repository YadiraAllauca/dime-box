## ADDED Requirements

### Requirement: Account for movement lists
When a photo or screenshot contains two or more movements and the user has more than one active account, the incomes and expenses with no identified account SHALL NOT be saved until the user chooses an account. The app SHALL ask once per image, listing those movements, with the default capture account preselected (otherwise the oldest active cash account, otherwise the oldest active account). Movements whose account was identified SHALL be decided without waiting.

The chosen account SHALL apply to all the listed movements, which then follow the automatic saving rules. The user SHALL be able to review them one by one instead. The question SHALL appear on the result screen, and in the inbox until it is answered.

#### Scenario: List without an account
- **WHEN** a screenshot shows five card payments and no account name
- **THEN** nothing is saved, and the app asks which account they belong to
- **WHEN** the user chooses Visa
- **THEN** the confident ones are saved on Visa, with Undo

#### Scenario: Some rows name their account
- **WHEN** a screenshot shows three payments and only one names the Visa
- **THEN** that one is saved on the Visa and the app asks about the other two

#### Scenario: Receipt
- **WHEN** a photo holds a single movement with no account
- **THEN** it is saved on the default capture account without asking

#### Scenario: Left unanswered
- **WHEN** the user closes the result screen without choosing
- **THEN** the movements count as waiting on Home and the inbox shows the same question

#### Scenario: Review one by one
- **WHEN** the user taps "Review one by one"
- **THEN** each movement appears as its own item to review

## MODIFIED Requirements

### Requirement: Automatic saving
When "Save captured transactions automatically" is on (the default), a classified capture SHALL be saved as a transaction without review if all of these hold:
- confidence is at least 0.8;
- the amount is above zero;
- no transaction with the same type and amount exists within one day of its date;
- for an income or expense, a category is available: the identified one, otherwise the active "Other" category of that kind;
- for a transfer, both the source and destination accounts were identified, exist, and differ.

The account of an income or expense SHALL be the one identified in the text, otherwise the one the user chooses when asked (see "Account for movement lists"), otherwise the default capture account chosen in Settings, otherwise the oldest active cash account, otherwise the oldest active account. Captures with no transaction found SHALL be dismissed automatically. All other captures SHALL wait for review. When one capture contains several transactions, each SHALL become its own capture and be decided separately.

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
