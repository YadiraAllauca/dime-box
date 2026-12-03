## 1. Native plugin

- [ ] 1.1 Create `NotificationCapture` Capacitor plugin in `android/app/src/main/java/app/dimebox/notifications/`
- [ ] 1.2 Implement `DimeBoxNotificationListener` (NotificationListenerService) with allowlist + pre-filter
- [ ] 1.3 Persistent queue with de-duplication
- [ ] 1.4 Plugin methods: getStatus, openSettings, listApps, setAllowedPackages, drain; foreground event
- [ ] 1.5 Register service in AndroidManifest with BIND_NOTIFICATION_LISTENER_SERVICE

## 2. Web bridge

- [ ] 2.1 `src/features/capture/native.ts`: typed plugin interface (registerPlugin), no-op on web
- [ ] 2.2 Drain on startup and on resume (`@capacitor/app`), ingest each item
- [ ] 2.3 Settings → Capture: access status, app picker, pause toggle, battery-optimization guide

## 3. Tests

- [ ] 3.1 Unit tests for the pre-filter (Kotlin) with real-world samples: payments, transfers, OTPs, promos
- [ ] 3.2 Vitest for the bridge: drained items go through `IncomingCaptureSchema` and `ingest`
- [ ] 3.3 Manual test on a device: payment while app closed → appears once in inbox
