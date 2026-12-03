## Context

`ingest({ origin: 'notification', text, sourceApp })` already exists, along with the review inbox and AI classification. What's missing is the Android side.

## Goals / Non-Goals

**Goals:** capture payments reliably even when the app is closed. Only process allowlisted apps. Drained captures go through the same auto-save rules as pasted ones (confident → saved, unclear → inbox).
**Non-Goals:** iOS, SMS permission (`READ_SMS` is restricted by Play policy and unnecessary when the bank app notifies).

## Decisions

- **NotificationListenerService in a local plugin.** The service runs in the app process when the system binds it, independent of the WebView. It writes matches to a small Room/SQLite queue (or a JSON file in app storage). The plugin exposes `getStatus()`, `openSettings()`, `listApps()`, `setAllowedPackages(string[])`, `drain(): {items}`, and emits `notificationCaptured` while the app is in the foreground.
- **Dedup**: key on `packageName + notification key + postTime`; banks often re-post or update the same notification.
- **Payload**: `title + "\n" + text + bigText`, truncated to 4000 characters, validated again with `IncomingCaptureSchema` in JS.
- **Draining**: on `App` `resume` and on startup, call `drain()` and `ingest()` each item. Auto-classification then runs as it does today.
- **Allowlist stored natively** (SharedPreferences) so the service can filter without the WebView.

## Data leaving the device

Unchanged: only allowlisted notification text goes to Claude, and only when auto-classify is on or the user taps Classify.

## Risks / Trade-offs

- [OEM battery killers stop the listener] → in-app guide to exclude Dime Box from battery optimization. `getStatus()` reports whether the listener is connected.
- [Notification text formats vary by bank] → Claude handles the variety, and the user reviews every item.
- [Sensitive content, e.g. OTP codes] → allowlist plus the native pre-filter. OTP-looking texts (a 4-8 digit code with no amount) are dropped.
