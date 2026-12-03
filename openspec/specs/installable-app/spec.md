# installable-app Specification

## Purpose
Run as an installable, offline-capable app on Android, as a PWA and as a Capacitor build.
## Requirements
### Requirement: Installable and offline
The app SHALL ship a web manifest and a service worker that precaches the app shell, so that every screen except AI classification and speech recognition works offline. The manifest SHALL include the name, icons, standalone display, and shortcuts with icons, in this order: take a photo, voice entry, new expense, new income, screenshot.

#### Scenario: Offline use
- **WHEN** the installed app is opened without connectivity
- **THEN** the user can view and add transactions

### Requirement: Updates
When a new version has been downloaded the app SHALL offer "Update" and "Later" instead of reloading on its own.

#### Scenario: New version available
- **WHEN** a new service worker is waiting
- **THEN** a banner offers to update now

### Requirement: Persistent storage
On startup the app SHALL request persistent storage so the browser does not evict the database under storage pressure.

#### Scenario: Startup
- **WHEN** the app starts
- **THEN** it calls `navigator.storage.persist()` if available

### Requirement: Android build
The same web build SHALL be packaged as an Android app through Capacitor (`appId: app.dimebox`).

#### Scenario: Sync Android project
- **WHEN** the developer runs `pnpm android:sync`
- **THEN** the web build is copied into the Android project

### Requirement: Main navigation
The bottom tab bar SHALL contain Home, Transactions, Budgets, Reports and Wallet. Settings SHALL be reachable from the profile avatar on Home. The tab bar SHALL be hidden on focused flows (transaction editor, account form).

#### Scenario: Reach settings
- **WHEN** the user taps the avatar on Home
- **THEN** Settings opens

