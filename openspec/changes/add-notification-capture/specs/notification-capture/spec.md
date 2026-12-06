## ADDED Requirements

### Requirement: Notification access
On Android the app SHALL show whether notification access is granted and whether the listener is running, and SHALL open the system settings screen to grant it. On the web, the section SHALL explain that this feature needs the Android app.

#### Scenario: Access not granted
- **WHEN** the user opens capture settings without granting access
- **THEN** the app shows "Allow notification access" and opens the system screen when tapped

#### Scenario: On the web
- **WHEN** the user opens Settings in the browser or the installed PWA
- **THEN** the section says notification capture needs the Android app and offers no controls

### Requirement: App allowlist
The user SHALL choose which installed apps are captured. Notifications from apps not on the allowlist MUST be discarded natively and never stored or passed to JavaScript. The user SHALL be able to pause capture without losing the allowlist.

#### Scenario: Non-allowlisted app
- **WHEN** a messaging app posts a notification
- **THEN** nothing is queued

#### Scenario: Paused
- **WHEN** capture is paused and an allowlisted bank posts a payment
- **THEN** nothing is queued

### Requirement: Reliable queueing
Matching notifications SHALL be queued natively while the app is closed, de-duplicated, and moved into the capture inbox with `origin: notification`, the source app and the time the notification was posted, when the app starts or resumes. A notification SHALL leave the native queue only after it was stored as a capture.

#### Scenario: App closed during payment
- **WHEN** a bank notification arrives while Dime Box is closed and the user opens it later
- **THEN** the notification appears in the capture inbox exactly once, dated when it was posted

#### Scenario: Re-posted notification
- **WHEN** the bank app posts the same text twice within two minutes
- **THEN** one item is queued

### Requirement: Pre-filter
The native side SHALL drop notifications that contain no digits, those with neither a currency marker nor a money keyword, and those that look like one-time codes without an amount.

#### Scenario: OTP message
- **WHEN** the bank posts "Your code is 482913"
- **THEN** it is not queued

#### Scenario: Card payment
- **WHEN** the bank posts "You paid $24.99 at Megogo with card ending 7024"
- **THEN** it is queued
