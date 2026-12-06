## 1. Transfers between own accounts (web)

- [x] 1.1 `autoDecision()`: transfer-side rules (ignore, review, merge) with Vitest cases
- [x] 1.2 `convertToTransfer()` in `src/db/repo.ts`
- [x] 1.3 Pipeline: apply `merge` and noted `dismiss`, serialize applying, undo returns every linked capture; pipeline tests
- [x] 1.4 Inbox: show `autoNote` on merged and ignored captures

## 2. Native plugin

- [x] 2.1 Create the `NotificationCapture` Capacitor plugin in `android/app/src/main/java/app/dimebox/notifications/` and register it in `MainActivity`
- [x] 2.2 Implement `DimeBoxNotificationListener` (NotificationListenerService) with allowlist, pause and pre-filter
- [x] 2.3 Persistent queue with de-duplication
- [x] 2.4 Plugin methods: getStatus, openSettings, openBatterySettings, listApps, setAllowedPackages, setPaused, drain, ack; foreground event
- [x] 2.5 Register the service in AndroidManifest with BIND_NOTIFICATION_LISTENER_SERVICE, launcher `<queries>`, keep rules

## 3. Web bridge

- [x] 3.1 `src/features/capture/native.ts`: typed plugin interface (registerPlugin), no-op on web
- [x] 3.2 Drain on startup, on resume and on the foreground event; ingest each item with its post time, then ack
- [x] 3.3 Settings → Notification capture: access status, app picker, pause toggle, battery-optimization shortcut

## 4. Tests

- [x] 4.1 JUnit tests for the pre-filter with real-world samples: payments, transfers, OTPs, promos
- [x] 4.2 Vitest for the bridge: drained items go through Zod and `ingest`, then are acked
- [ ] 4.3 Build the Android project and run the JUnit tests (needs the Android SDK)
- [ ] 4.4 Manual test on a device: payment while app closed → appears once in inbox; transfer between two allowlisted banks → one transfer
