## MODIFIED Requirements

### Requirement: Capture intake
The system SHALL accept captured text from pasting in the app and from the Android share sheet. The share sheet uses the Web Share Target at `/capture/share` with `POST multipart/form-data`. The system SHALL also accept up to 10 images shared the same way; each one is processed as a screenshot capture. Every text capture SHALL be validated (3 to 4000 characters) and stored with its origin and time. Whether a capture becomes a transaction without review is governed by the auto-save rules.

#### Scenario: Share from another app
- **WHEN** the user shares a bank SMS to Dime Box
- **THEN** the text is stored as a capture and classified if an API key is set

#### Scenario: Share screenshots from the gallery
- **WHEN** the user selects two screenshots in the gallery and shares them to Dime Box
- **THEN** both are read as screenshot captures, and the stashed files are removed
