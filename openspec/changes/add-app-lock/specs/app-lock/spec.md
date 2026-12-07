## ADDED Requirements

### Requirement: Optional app lock
The Android app SHALL offer an app lock in Settings, off by default. It SHALL only be offered in the Android app. Switching it on SHALL require that the phone has a screen lock and that the user passes the system authentication prompt; switching it off SHALL also require passing the prompt. The on/off state SHALL be stored on the device outside the database and SHALL NOT be part of a backup.

#### Scenario: Turn on
- **WHEN** the user switches on the app lock and confirms with a fingerprint
- **THEN** the lock is on and the app stays open

#### Scenario: No screen lock
- **WHEN** the phone has no PIN, pattern, password or biometrics set up
- **THEN** the switch is disabled and explains that a screen lock is needed

#### Scenario: Turn off
- **WHEN** the user switches the lock off and cancels the prompt
- **THEN** the lock stays on

#### Scenario: Browser or PWA
- **WHEN** the app runs outside the Android build
- **THEN** no app lock setting is shown

### Requirement: Unlock before showing data
While the lock is on, the app SHALL show a lock screen instead of any ledger content on a cold start and when it returns after more than 60 seconds in the background. The lock screen SHALL open the system prompt by itself and offer a button to open it again. Authentication SHALL accept the phone's biometrics or its PIN, pattern or password. After unlocking, the app SHALL continue to the screen that was requested.

#### Scenario: Cold start
- **WHEN** the user opens Dime Box with the lock on
- **THEN** the lock screen and the system prompt appear, and Home appears only after a successful fingerprint

#### Scenario: Short trip away
- **WHEN** the user leaves to the image picker and returns within 60 seconds
- **THEN** the app is still unlocked

#### Scenario: Long trip away
- **WHEN** the app returns after five minutes in the background
- **THEN** the lock screen is shown

#### Scenario: Cancelled prompt
- **WHEN** the user dismisses the system prompt
- **THEN** the lock screen stays, with an "Unlock" button

#### Scenario: Fingerprint fails
- **WHEN** the fingerprint is rejected repeatedly
- **THEN** the system prompt offers the device PIN, pattern or password

#### Scenario: Opened from a shortcut
- **WHEN** the user picks "New expense" from the app icon menu with the lock on
- **THEN** the expense screen opens after unlocking

### Requirement: Hidden outside the app
While the lock is on, the app window SHALL be marked secure, so the recents screen shows no content and screenshots of the app are blocked.

#### Scenario: Recents
- **WHEN** the user opens the recents screen with the lock on
- **THEN** the Dime Box card shows no balances or transactions

### Requirement: Background work while locked
Notification capture SHALL keep queueing while the app is locked. Queued notifications and due recurring transactions SHALL be processed after the app is unlocked.

#### Scenario: Bank notification while locked
- **WHEN** a bank notification arrives while Dime Box is locked
- **THEN** it is queued, and it is classified once the user unlocks
