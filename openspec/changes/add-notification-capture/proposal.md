## Why

Typing every card payment is the main reason people stop tracking. Banks and wallets already post a notification for each payment, so reading those notifications on Android and sending them to the review inbox removes most manual entry.

Moving money between two of the user's own accounts makes both banks notify: one "you sent 100", one "you received 100". Recorded as they come, that is an expense plus an income that distort the reports, or a transfer plus a second movement that breaks a balance. Captures have to recognize the two sides as one transfer.

## What Changes

- A local Capacitor plugin (`NotificationCapture`, Java, like the rest of the Android project) built on Android's `NotificationListenerService`.
- The user picks which apps to listen to (allowlist, e.g. their bank and wallet apps). Notifications from any other app are ignored on the native side and never reach JavaScript.
- Matching notifications are queued natively (so nothing is lost while the WebView is closed) and moved into the existing capture inbox (`origin: notification`, with the time the notification was posted) when the app opens or resumes.
- Settings screen: grant notification access (opens the system screen), pick the allowed apps, pause capture, battery-optimization shortcut.
- Cheap native pre-filter: only queue notifications whose text contains a digit and a currency marker or a keyword, to skip OTPs and promotions before they reach Claude.
- Transfer reconciliation in the auto-save rules: the second side of a transfer between own accounts is merged into, or ignored in favor of, a single transfer. It applies to every capture origin and stays undoable.
- Captures are applied one at a time, so two sides classified together still see each other.

Native (Capacitor) code: required for the listener, queue and settings bridge. Android only; iOS doesn't allow reading other apps' notifications. Transfer reconciliation is plain web code.

## Capabilities

### New Capabilities
- `notification-capture`: listening to allowed apps' notifications on Android and feeding them into the capture inbox.

### Modified Capabilities
- `capture-inbox`: automatic saving reconciles the two sides of a transfer between own accounts; undo covers merged captures.

## Impact

- `android/app/src/main/java/app/dimebox/notifications/*` (service, plugin, queue, filter), `AndroidManifest.xml` (service with `BIND_NOTIFICATION_LISTENER_SERVICE`, launcher `<queries>`), `MainActivity` (plugin registration).
- `src/features/capture/native.ts` (bridge: drain the queue into `ingest()`), `NotificationCaptureSettings.tsx`, `Layout.tsx` (drain on open and resume).
- `src/features/capture/autoDecision.ts`, `pipeline.ts`, `CapturePage.tsx`, `src/db/repo.ts`, `CaptureItem.autoNote` (not indexed, no Dexie version).
- No new dependency: a third-party plugin that reads every notification is a privacy risk, so the plugin is written in-repo. Resume is detected with `visibilitychange`, as recurring transactions already do, so `@capacitor/app` isn't needed.
