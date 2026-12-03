## Why

Typing every card payment is the main reason people stop tracking. Banks and wallets already post a notification for each payment, so reading those notifications on Android and sending them to the review inbox removes most manual entry.

## What Changes

- A local Capacitor plugin (`NotificationCapture`, Kotlin) built on Android's `NotificationListenerService`.
- The user picks which apps to listen to (allowlist, e.g. their bank and wallet apps). Notifications from any other app are ignored on the native side and never reach JavaScript.
- Matching notifications are queued natively (so nothing is lost while the WebView is closed) and drained into the existing capture inbox (`origin: notification`) when the app opens or resumes.
- Settings screen: grant notification access (opens the system screen), pick the allowed apps, pause capture.
- Cheap native pre-filter: only queue notifications whose text contains a digit and a currency marker or a keyword, to skip OTPs and promotions before they reach Claude.

Native (Capacitor) code: required. Android only. iOS doesn't allow reading other apps' notifications.

## Capabilities

### New Capabilities
- `notification-capture`: listening to allowed apps' notifications on Android and feeding them into the capture inbox.

### Modified Capabilities

## Impact

- `android/app/src/main/java/app/dimebox/notifications/*` (service, plugin, queue), `AndroidManifest.xml` (service with `BIND_NOTIFICATION_LISTENER_SERVICE`).
- `src/features/capture/native.ts` (bridge: drain the queue into `ingest()`), settings UI.
- No new third-party dependency: a third-party plugin that reads every notification is a privacy risk, so the plugin is written in-repo (about 200 lines of Kotlin).
