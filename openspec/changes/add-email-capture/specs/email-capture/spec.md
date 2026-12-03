## ADDED Requirements

### Requirement: Gmail notifications as e-mail captures
When the Gmail app is on the notification allowlist, its captured notifications SHALL be stored with `origin: email`.

#### Scenario: Receipt e-mail arrives
- **WHEN** Gmail notifies "Your order total is $54.10" from a store
- **THEN** the review inbox shows it as an e-mail capture

### Requirement: Gmail API sync (opt-in)
When the user connects a Google account and saves a search query, the app SHALL fetch new matching messages on start or resume (at most every 15 minutes) and ingest each message once, keyed by its Gmail message id.

#### Scenario: No duplicates
- **WHEN** the same message matches on two consecutive syncs
- **THEN** it is ingested only once

### Requirement: Minimal access
The Gmail integration MUST request only the `gmail.readonly` scope, MUST fetch only messages matching the user's query, and SHALL let the user disconnect, which deletes the stored token.

#### Scenario: Disconnect
- **WHEN** the user taps Disconnect
- **THEN** the token is removed and syncing stops
