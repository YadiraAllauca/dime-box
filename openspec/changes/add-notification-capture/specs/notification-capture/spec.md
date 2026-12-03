## ADDED Requirements

### Requirement: Notification access
On Android the app SHALL show whether notification access is granted and SHALL open the system settings screen to grant it. On the web, the section SHALL explain that this feature needs the Android app.

#### Scenario: Access not granted
- **WHEN** the user opens capture settings without granting access
- **THEN** the app shows "Allow notification access" and opens the system screen when tapped

### Requirement: App allowlist
The user SHALL choose which installed apps are captured. Notifications from apps not on the allowlist MUST be discarded natively and never stored or passed to JavaScript.

#### Scenario: Non-allowlisted app
- **WHEN** a messaging app posts a notification
- **THEN** nothing is queued

### Requirement: Reliable queueing
Matching notifications SHALL be queued natively while the app is closed, de-duplicated, and moved into the capture inbox with `origin: notification` and the source package name when the app starts or resumes.

#### Scenario: App closed during payment
- **WHEN** a bank notification arrives while Dime Box is closed and the user opens it later
- **THEN** the notification appears in the review inbox exactly once

### Requirement: Pre-filter
The native side SHALL drop notifications that contain no digits, and those that look like one-time codes without an amount.

#### Scenario: OTP message
- **WHEN** the bank posts "Your code is 482913"
- **THEN** it is not queued
