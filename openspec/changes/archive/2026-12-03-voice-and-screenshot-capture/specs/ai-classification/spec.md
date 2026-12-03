## MODIFIED Requirements

### Requirement: Claude extraction
When an API key is configured, the system SHALL send the following to the selected Claude model and nothing else:
- today's date;
- the active category ids and names;
- the active account ids, names and card digits;
- the captured text (including dictated sentences) or, for screenshot captures, the downscaled image.

For text, it SHALL request one structured result: whether it is a transaction, type, amount, currency, payee, category id, account id, date and confidence. For images, it SHALL request a list of such results, each with the line it was read from.

#### Scenario: Classify a card notification
- **WHEN** the text "You paid $24.99 at Megogo with card ending 7024" is classified
- **THEN** the suggestion is an expense of 2499 minor units, payee Megogo, on the account whose digits are 7024

#### Scenario: Relative date
- **WHEN** the dictated text says "yesterday"
- **THEN** the suggested date is the previous local day
