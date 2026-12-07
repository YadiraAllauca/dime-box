## Context

The Android build is a Capacitor WebView over IndexedDB. There is already one local plugin (`NotificationCapturePlugin`) with a Zod-validated bridge in `src/features/capture/native.ts`; the lock follows the same shape. `BridgeActivity` is an `AppCompatActivity`, which is what `BiometricPrompt` needs.

## Goals / Non-Goals

**Goals**
- Nothing from the ledger is visible, in the app or in recents, until the owner authenticates.
- No new secret to remember: reuse the phone's biometrics and screen lock.
- No third-party plugin.

**Non-Goals**
- Encrypting the database. The data stays readable to anyone with root, a debugger or an unlocked ADB session. This is a privacy screen against someone holding the unlocked phone.
- A separate in-app PIN.
- Locking the PWA or the browser build: the web has no device-credential prompt that works offline without a server. The Settings section is hidden there.

## Decisions

- **Local plugin on `androidx.biometric`**, authenticators `BIOMETRIC_WEAK | DEVICE_CREDENTIAL`. This combination works on every API level from minSdk 26 and accepts Samsung face unlock; `BIOMETRIC_STRONG | DEVICE_CREDENTIAL` is not supported on API 28-29. Alternative considered: a community biometric plugin. Rejected: a new dependency for about 100 lines of Java.
- **State lives in native SharedPreferences**, not in Dexie settings. Native code can then apply `FLAG_SECURE` in `onCreate`, before the WebView paints, and the flag cannot arrive through an imported backup. The web reads it through `AppLock.getStatus()`.
- **Native owns "locked"**. The plugin records when the activity stopped; on resume it reports locked if the lock is on and more than 60 s passed, or if the process is new. The web gate asks the plugin instead of keeping its own clock, so a WebView reload cannot skip the lock.
- **Gate at the router root.** A `LockGate` renders the lock screen instead of the routes until the plugin reports unlocked. The launch splash stays up until the first status answer, so no ledger frame is painted first. Effects that touch data on resume (recurring transactions, notification drain) wait for unlock.
- **`FLAG_SECURE` whenever the lock is on**, not only while locked. The recents snapshot is taken as the app pauses, too late to hide content from the web side. Cost: the owner cannot screenshot Dime Box while the lock is on.
- **60 s grace period**, fixed. Long enough for the system camera, the image picker and the notification-access settings round trip; short enough that a phone left on a table is locked.

## Risks / Trade-offs

- Screen lock removed while the app lock is on → the prompt cannot run. The plugin then reports the lock as off and clears it; the phone has no protection of its own in that state anyway.
- Biometric lockout after failed attempts → the system prompt falls back to the device credential by itself.
- Share target and shortcuts open the app locked → the gate keeps the requested route and continues to it after unlock.
- No data leaves the device: the prompt and its result stay in Android.

## Open Questions

- Should blocking screenshots be a separate switch from the lock?
- Is a fixed 60 s right, or should Settings offer "immediately / 1 min / 5 min"?
