## 1. Native plugin

- [ ] 1.1 Add `androidx.biometric` and an `AppLock` plugin: `getStatus` (available, enabled, locked), `setEnabled`, `unlock`
- [ ] 1.2 Store the enabled flag in SharedPreferences; apply `FLAG_SECURE` in `MainActivity.onCreate` and when the flag changes
- [ ] 1.3 Lock decision as a pure Java class (new process, or stopped for more than 60 s) with JVM unit tests
- [ ] 1.4 Clear the lock when the phone no longer has a screen lock

## 2. Web gate

- [ ] 2.1 `src/features/lock/native.ts`: Zod-validated bridge, no-op outside Android, with tests
- [ ] 2.2 `LockGate` at the router root and the lock screen (auto prompt, "Unlock" button), with component tests
- [ ] 2.3 Keep the launch splash until the first status answer
- [ ] 2.4 Hold recurring transactions and the notification drain until unlocked

## 3. Settings

- [ ] 3.1 Security section with the switch, disabled state and explanation; hidden outside Android
- [ ] 3.2 Test that no lock state reaches a backup (backup round-trip unchanged)

## 4. Finish

- [ ] 4.1 `pnpm check`, `pnpm build`, `pnpm android:install` and a manual pass on the phone: cold start, 60 s return, recents, shortcut, share target
