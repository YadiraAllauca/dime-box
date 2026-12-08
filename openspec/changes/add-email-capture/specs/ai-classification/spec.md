## MODIFIED Requirements

### Requirement: Claude extraction
When an API key is configured, the system SHALL send the following to the selected Claude model and nothing else:
- today's date;
- the active category ids and names;
- the active account ids, names and card digits;
- the app or e-mail address that sent the text, when known;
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

#### Scenario: Money received in a wallet
- **WHEN** an e-mail from the Deuna address says "Recibiste $5,00", no digits match, and one account is named "De Una"
- **THEN** the result is an income of 500 minor units on that account
