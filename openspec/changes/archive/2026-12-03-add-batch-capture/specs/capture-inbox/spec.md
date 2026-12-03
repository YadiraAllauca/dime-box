## ADDED Requirements

### Requirement: Batch intake
The system SHALL accept several captured messages at once at `/capture/batch`. The messages SHALL be read from the URL fragment, separated by `~~~`. Each message SHALL be validated and processed through the normal capture pipeline. Messages that are empty, too short, or exact duplicates of another message in the batch or of a capture from the last 7 days SHALL be skipped, and at most 50 messages SHALL be taken. The fragment SHALL be cleared after reading. A summary of saved, to-review, ignored and failed items SHALL be shown.

#### Scenario: Tile sends three notifications
- **WHEN** MacroDroid opens `/capture/batch#Paid $5 at Starbucks ~~~ Paid $40 at Shell ~~~ Your code is 123456`
- **THEN** three captures are created and classified, and the summary updates as each one is saved, sent to review, or ignored

#### Scenario: Same notification twice
- **WHEN** a batch contains a message already captured two days ago
- **THEN** it is skipped and counted as a duplicate

#### Scenario: Reload
- **WHEN** the user reloads the summary page
- **THEN** no capture is created again
