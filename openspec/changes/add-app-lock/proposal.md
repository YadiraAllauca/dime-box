## Why

Dime Box holds the owner's full financial picture, and anyone who picks up the unlocked phone can open it. The app should be able to ask for the phone's fingerprint, face or screen-lock PIN before showing anything.

## What Changes

- New optional app lock, off by default, switched on in Settings → Security. Android app only.
- When on, the app shows a lock screen on a cold start and when it returns after more than 60 seconds in the background. Unlocking uses the system prompt: biometrics, with the device PIN, pattern or password as the fallback.
- While the lock is on, the window is marked secure: no preview in the recents screen and no screenshots of the app.
- It can only be switched on when the phone has a screen lock, and switching it on or off requires passing the prompt.
- The on/off state is kept in native storage on the phone. It never enters IndexedDB or a backup.
- Notification capture keeps queueing while the app is locked; queued items are brought in after unlock.

Native (Capacitor) code: a local `AppLock` plugin (system prompt, secure window flag, stored state, background timer). Plain web code: the lock screen, the gate around the routes, and the Settings section.

## Capabilities

### New Capabilities
- `app-lock`: optional device-credential lock in front of the Android app.

### Modified Capabilities

## Impact

`android/app/src/main/java/app/dimebox/lock/*` (new), `MainActivity.java`, `android/app/build.gradle` (`androidx.biometric`), `src/features/lock/*` (new), `src/app/Layout.tsx` or the router root, `src/features/settings/SettingsPage.tsx`. No Dexie schema change.
