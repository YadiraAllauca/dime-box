# ai-classification Specification

## Purpose
Use Claude to turn captured text into a pre-filled transaction suggestion, validated against on-device data.
## Requirements
### Requirement: Claude extraction
When an API key is configured, the system SHALL send the following to the selected Claude model and nothing else:
- today's date;
- the active category ids and names;
- the active account ids, names and card digits;
- the captured text (including dictated sentences) or, for screenshot captures, the downscaled image.

It SHALL request a list of every transaction found, each with: type, amount, currency, payee, category id, account id, destination account id for transfers, date, confidence, and the line it was read from. An empty list means no transaction.

#### Scenario: Classify a card notification
- **WHEN** the text "You paid $24.99 at Megogo with card ending 7024" is classified
- **THEN** the result is one expense of 2499 minor units, payee Megogo, on the account whose digits are 7024

#### Scenario: Several in one sentence
- **WHEN** the dictated text is "25 on lunch with the visa, 10 on a taxi in cash and I got paid 500"
- **THEN** the result has two expenses on different accounts and one income

#### Scenario: Relative date
- **WHEN** the dictated text says "yesterday"
- **THEN** the suggested date is the previous local day

### Requirement: Output validation
The system MUST parse the amount with its own money parser, drop category ids that don't exist or whose kind contradicts the type, drop unknown account ids, clamp confidence to 0..1, and mark the result as not a transaction when no amount is found.

#### Scenario: Hallucinated id
- **WHEN** the model returns an account id that doesn't exist
- **THEN** the suggestion has no account and the user picks one

### Requirement: Configuration and failure
The API key SHALL be entered in Settings and stored only on the device. Without a key, classification SHALL be disabled with a link to Settings. Network, API or refusal errors SHALL mark the item `failed` with a readable message and allow retry. The AI SDK SHALL be loaded only when classification runs.

#### Scenario: No key
- **WHEN** no API key is saved
- **THEN** the inbox explains how to enable AI and items stay pending

### Requirement: Receipts versus movement lists
When an image is a purchase receipt or invoice, extraction SHALL return a single movement with the receipt's total, merchant and date, not one per line item. When an image is a list of account movements, extraction SHALL return one movement per row.

#### Scenario: Receipt with many items
- **WHEN** a photo of a receipt lists 12 products and a total of 86.40
- **THEN** one expense of 86.40 is returned

