## MODIFIED Requirements

### Requirement: Installable and offline
The app SHALL ship a web manifest and a service worker that precaches the app shell, so that every screen except AI classification and speech recognition works offline. The manifest SHALL include the name, icons, standalone display, and shortcuts with icons, in this order: take a photo, voice entry, new expense, new income, screenshot.

#### Scenario: Offline use
- **WHEN** the installed app is opened without connectivity
- **THEN** the user can view and add transactions
