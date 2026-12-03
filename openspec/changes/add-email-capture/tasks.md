## 1. Tier 1: Gmail via notifications

- [ ] 1.1 Map captures from `com.google.android.gm` to `origin: email`
- [ ] 1.2 Suggest Gmail in the allowlist picker with an explanation

## 2. Tier 2: Gmail API (optional)

- [ ] 2.1 Pick and add a Capacitor Google sign-in plugin that supports Capacitor 9
- [ ] 2.2 Google Cloud OAuth client (Android) + docs in `docs/email-setup.md`
- [ ] 2.3 Dexie v2 migration: `emailSeen` table
- [ ] 2.4 Gmail client: list by query, get message, HTML→text, cap length
- [ ] 2.5 Sync on start/resume with 15-minute throttle
- [ ] 2.6 Settings → E-mail: connect, query editor with presets, last sync, disconnect

## 3. Tests

- [ ] 3.1 HTML→text extraction on sample receipts
- [ ] 3.2 De-dup by message id across syncs
- [ ] 3.3 Migration test from v1 to v2
