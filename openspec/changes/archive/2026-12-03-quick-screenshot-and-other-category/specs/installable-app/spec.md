## MODIFIED Requirements

### Requirement: Installable and offline
The app SHALL ship a web manifest (name, icons, standalone display, shortcuts for new expense, new income, voice entry and add screenshot) and a service worker that precaches the app shell, so that every screen except AI classification and speech recognition works offline.

#### Scenario: Offline use
- **WHEN** the installed app is opened without connectivity
- **THEN** the user can view and add transactions
