## Why

Deuna and other banks e-mail the owner for every payment made and received, with the amount, date, counterparty, masked account and transaction number. Neither Deuna nor Banco Pichincha was found to offer an API for personal accounts, and the installed PWA can't read notifications. Reading those e-mails records movements without typing them and without replacing the PWA.

## What Changes

- **A small Google Apps Script in the owner's Google account.** It is published as a web app, protected by a long random key, and returns only messages from the bank senders written in its code. The repository holds the code and a setup guide; the owner pastes it once.
- **Settings → E-mail capture.** The owner pastes the script URL and key, tests the connection, and sees the last sync. "Sync now" and Disconnect are there too.
- **Sync when the app opens or comes back to the front.** Each new message is stored once as a capture with `origin: email` and follows the existing classification, auto-save and undo rules.
- **Deuna first.** Other banks are added later by adding a sender to the script. A bank that writes to a different Gmail account needs several connections or a forwarding filter, which is outside this change.

This replaces the earlier plan in this change (Gmail notifications through the Android app, then the Gmail API with a Capacitor sign-in plugin).

Native (Capacitor) code: none. The sync is plain web code.

## Capabilities

### New Capabilities
- `email-capture`: bringing bank e-mails into the capture inbox through the owner's own Apps Script.

### Modified Capabilities
- `ai-classification`: Claude is also told which app or address sent the text, to recognize the account.

## Impact

- New: `docs/email-capture/` (script, manifest, setup guide), `src/features/capture/email.ts`, a Settings section, and a Dexie version adding the `emailSeen` table.
- Changed: `src/app/Layout.tsx` (sync on open and resume), `src/db/settings.ts` (device-only keys), `README.md`.
- `openspec/config.yaml` says there is no backend and that data stays on the device. Dime Box still runs no server and stores nothing online, but the context should mention this optional script.
- No new npm dependencies and no cost at personal volume.
