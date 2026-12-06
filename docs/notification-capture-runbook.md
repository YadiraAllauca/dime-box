# Runbook: notification capture on Android

How to build the Android app, install it on a phone, turn on notification capture and check that it works. Spec and design: `openspec/changes/add-notification-capture/`.

**State of the code:** the web side passes `pnpm check` and `pnpm build`. The Android side (`android/app/src/main/java/app/dimebox/notifications/`) has never been compiled or run on a device. Expect to fix something in steps 3 to 6.

## 0. Why the PWA isn't enough

A PWA can't read other apps' notifications. This feature needs the native Android app; everything else works the same in both.

Two consequences:

- The PWA and the Android app keep **separate data**, even on the same phone. Step 4 moves it over.
- The Android app carries its own copy of the web build. It does **not** update when you deploy; see step 8.

## 1. One-time setup on the Mac

- [ ] Install Android Studio: `brew install --cask android-studio`
- [ ] Open it once and finish the setup wizard so it downloads the Android SDK.
- [ ] `adb` is already installed (`/opt/homebrew/bin/adb`).

The project targets SDK 37. If that platform is missing, Android Studio offers to install it when the project first syncs; accept.

## 2. One-time setup on each phone

- [ ] Settings → About phone → tap **Build number** 7 times (enables Developer options).
- [ ] Settings → System → Developer options → turn on **USB debugging**.
- [ ] Connect the phone by cable and accept the "Allow USB debugging?" prompt.
- [ ] Check the Mac sees it: `adb devices` lists the phone as `device` (not `unauthorized`).

## 3. Build and install

```bash
pnpm install
pnpm android:sync   # builds the web app and copies it into android/
pnpm android:open   # opens the project in Android Studio
```

- [ ] Wait for the Gradle sync to finish (first time takes a few minutes).
- [ ] Pick the phone in the device dropdown at the top and press **Run ▶**.
- [ ] Dime Box opens on the phone as a normal app.

If the build fails, copy the first error from the **Build** tab. The Java in `notifications/` is the untested part.

**Run the native unit tests** (once per code change): in Android Studio, right-click `app/src/test/java/app/dimebox/notifications/NotificationFilterTest` → Run. From a terminal: `cd android && ./gradlew testDebugUnitTest`.

**Other phones without a cable:**

```bash
cd android && ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

Send that file to the phone and open it. Android asks to allow installing from that source. An app installed from a file may have notification access blocked as a "restricted setting" (Android 13+): App info → ⋮ → **Allow restricted settings**, then continue with step 5.

## 4. Move your data from the PWA

- [ ] In the PWA: Settings → Backup → **Export backup**.
- [ ] In the Android app: Settings → Backup → **Restore a backup**, pick that file.
- [ ] In the Android app: Settings → AI → paste the Anthropic API key again. The key is never in backups.
- [ ] Check that "Classify new captures automatically" and "Save captured transactions automatically" are on.
- [ ] From now on use only the Android app on that phone. Uninstall the PWA there to avoid two diverging copies.

## 5. Turn on notification capture

In the Android app, Settings → **Notification capture**:

- [ ] **Allow notification access** → find Dime Box in the system list and turn it on. Back in the app the row should say "Allowed and listening".
- [ ] **Apps to read → Choose** → tick your bank and wallet apps → Done. Everything else is ignored on the phone.
- [ ] If a **Battery optimization** row shows, tap Open and set Dime Box to "Don't optimize" / "Unrestricted".
- [ ] Make sure each bank app has its own notifications enabled.

Account matching: Claude ties a notification to an account by the bank name or the last digits in the text. Give each account its **last digits** (the mask field in the account form) so "card ending 7024" lands on the right one. The transfer rules below depend on this.

## 6. Test on the device

Record what each bank's notification actually says while you do this; real samples are what the pre-filter needs.

| # | Do this | Expected |
| --- | --- | --- |
| 1 | App open: make a small card payment | Within seconds a transaction appears, or an item in the Inbox |
| 2 | Close the app (swipe it away), make a payment, open the app | The payment appears **once**, dated when the bank notified, not when you opened the app |
| 3 | Receive money on one account | An income is saved or waits in the Inbox |
| 4 | Move money between two of your own accounts, both banks allowlisted | **One** transfer between the two accounts; no separate expense and income |
| 5 | Inbox → Undo on either side of that transfer | The transfer is deleted and both captures are under "Needs review" |
| 6 | Trigger a one-time code (log in to the bank) | Nothing is captured |
| 7 | Get a notification from an app that isn't allowlisted | Nothing is captured |
| 8 | Turn on **Pause capture**, make a payment | Nothing is captured; turn pause off afterwards |
| 9 | Restart the phone, make a payment without opening Dime Box first, then open it | The payment appears |

- [ ] When 1 to 9 pass, tick tasks 4.3 and 4.4 in `openspec/changes/add-notification-capture/tasks.md`.

## 7. Troubleshooting

| Symptom | Check |
| --- | --- |
| "Allowed, but the listener is not running" | Turn notification access off and on again in the system screen, or restart the phone. Set battery to unrestricted. On Xiaomi, Huawei, Oppo and some Samsung models also enable "Autostart" for Dime Box. |
| Nothing is captured | Is the bank app ticked in "Apps to read"? Is capture paused? Does the bank's notification show an amount? Text with no currency symbol, no two-decimal number and no money keyword is dropped by `NotificationFilter`. |
| A payment is captured but stays in the Inbox | Read the reason on the card: low confidence, no category, possible duplicate. That is the normal review path. |
| Captured but never classified | No API key in this app (step 4), or no network when the app was opened. Tap Classify on the card. |
| A transfer shows as an expense plus an income | The amounts differ (fee, exchange), the dates are more than a day apart, or the text doesn't name the account. Check the accounts' last digits. |
| Two unrelated movements were merged into a transfer | Inbox → Undo, then save each one from "Needs review". |
| App picker is empty | The `<queries>` block in `AndroidManifest.xml` is missing from the installed build; rebuild. |
| "Allow notification access" is greyed out | Restricted setting on an app installed from a file: App info → ⋮ → Allow restricted settings. |
| The app crashes on start after a release build | Check the keep rule for `app.dimebox.notifications.**` in `android/app/proguard-rules.pro`. |

To see what the listener does on a connected phone: `adb logcat | grep -i dimebox`.

## 8. Updating the app later

The Android app doesn't pick up a web deploy. After any change, web or native:

```bash
pnpm android:sync
pnpm android:open   # Run ▶ again, on each phone
```

Installing over the existing app keeps its data, the allowlist and the notification access. Uninstalling deletes all of it: export a backup first.

## 9. Known limits

- Android only.
- A notification is captured when it arrives, but classified when the app is next opened.
- The two sides of a transfer are matched only with equal amounts, within one day.
- With "Save captured transactions automatically" off, nothing is matched, and the review card can't save a transfer.
