## Context

`ingest({ origin: 'notification', text, sourceApp })` already exists, along with the review inbox and AI classification. What's missing is the Android side, and a rule for transfers between own accounts, which notifications make common: each bank reports its own side.

## Goals / Non-Goals

**Goals:** capture payments reliably even when the app is closed. Only process allowlisted apps. Drained captures go through the same auto-save rules as pasted ones (confident → saved, unclear → inbox). A transfer between own accounts ends up as one transfer, whichever side arrives first.
**Non-Goals:** iOS, SMS permission (`READ_SMS` is restricted by Play policy and unnecessary when the bank app notifies), classifying while the app is closed (Claude is called from the WebView), pairing sides whose amounts differ (fees, currency exchange), saving a transfer from the manual review card.

## Decisions

- **NotificationListenerService in a local plugin, in Java.** The Android project is Java with no Kotlin Gradle setup; four small classes don't justify adding it. The service runs in the app process when the system binds it, independent of the WebView. It writes matches to a JSON queue in SharedPreferences (capped at 200 items). The plugin exposes `getStatus()`, `openSettings()`, `openBatterySettings()`, `listApps()`, `setAllowedPackages()`, `setPaused()`, `drain()`, `ack()`, and emits `notificationCaptured` while the app is in the foreground.
- **Dedup**: banks re-post or update the same notification with a new post time, so the key is `package + text`; a repeat within two minutes is dropped. Recent keys are kept after draining.
- **Payload**: `title + "\n" + bigText (or text)`, truncated to 4000 characters, plus package, app label and post time. Validated again with Zod in JS.
- **Draining**: on startup, on `visibilitychange` to visible, and on `notificationCaptured`. `drain()` returns the queue without removing it; `ack(ids)` removes what was ingested, so a crash in between re-delivers rather than loses. The capture's `receivedAt` is the notification's post time, not the drain time, because dates and the transfer window depend on it.
- **Allowlist and pause stored natively** (SharedPreferences) so the service can filter without the WebView.
- **App picker**: launcher apps via `queryIntentActivities(MAIN/LAUNCHER)` with a matching `<queries>` entry; no `QUERY_ALL_PACKAGES`.

### Transfers between own accounts

Decided in `autoDecision()` (pure), from the transactions within one calendar day of the capture's date. Amounts must be equal.

| Capture | Already recorded | Result |
| --- | --- | --- |
| income on A / expense on A (A named in the text) | transfer into A / out of A | ignored: "Already recorded as a transfer" |
| income or expense, no account named | any transfer of that amount | review: "Possibly part of a transfer" |
| income on A (named) | captured expense on B ≠ A, same currency | that expense becomes transfer B → A |
| expense on A (named) | captured income on B ≠ A, same currency | that income becomes transfer A → B |
| transfer A → B | transfer A → B | ignored |
| transfer A → B | captured expense on A, or captured income on B | it becomes transfer A → B |

- Only transactions with `source: 'capture'` are converted, and never ones tied to a debt, loan, schedule or temporary budget: a manual entry is the user's statement and is left alone.
- A merge keeps one transaction; both captures point to it and carry `autoNote`. Undo on either deletes the transfer and sends every capture linked to it back to review, where they can be saved separately. That is the correction path for a false match (a 20 purchase on one account and 20 received on another the same day).
- Claude already returns `transfer` when a text names both accounts; the table covers that case as well as two one-sided texts.
- **Serialized apply.** Extraction calls still run in parallel, but storing suggestions and deciding runs through one promise chain. Otherwise two sides drained together are both decided before either is saved.

## Data leaving the device

Unchanged: only allowlisted notification text goes to Claude, and only when auto-classify is on or the user taps Classify. Reconciliation is local.

## Risks / Trade-offs

- [OEM battery killers stop the listener] → Settings shows whether the listener is connected and links to the battery-optimization screen.
- [Notification text formats vary by bank] → Claude handles the variety, and unclear items wait for review.
- [Sensitive content, e.g. OTP codes] → allowlist plus the native pre-filter. Texts with a code word and no amount are dropped.
- [Two unrelated movements of the same amount merged into a transfer] → needs opposite directions, different accounts, one named account and one day; undoable for 7 days.
- [The native code can't be compiled on a machine without the Android SDK] → the pre-filter has JVM unit tests to run from Android Studio; the device test stays manual.
