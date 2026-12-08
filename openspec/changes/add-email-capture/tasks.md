## 1. Checks before building

- [x] 1.1 Desktop Chrome can read the answer of an Apps Script web app (invented data; reported by the owner, 2026-12-07)
- [ ] 1.2 Owner: note the exact sender address of the Deuna payment and receipt e-mails (given: `notificaciones@deunaapp.com`; confirm that receipts use it too)
- [ ] 1.3 Owner: receive a small Deuna-to-Deuna payment and check that an e-mail arrives
- [ ] 1.4 Confirm that the script reads Gmail with only the `gmail.readonly` scope; if not, stop and ask the owner

## 2. Apps Script

- [x] 2.1 `docs/email-capture/Code.gs`: `createKey()`, key check, fixed `SENDERS`, exact sender match, paging, plain text capped at 4000 characters
- [x] 2.2 `docs/email-capture/appsscript.json`: `gmail.readonly` only, advanced Gmail service, run as owner
- [x] 2.3 `docs/email-capture/README.md`: step-by-step setup, account last digits, replacing the key, removing the script

## 3. Storage

- [x] 3.1 New Dexie version with the `emailSeen` table, plus a migration test
- [x] 3.2 Device-only settings: `emailScriptUrl`, `emailScriptKey`, `emailConnectedAt`, `emailSyncedAt`, `emailSyncError`; backup test that they are excluded and survive a restore

## 4. Sync

- [x] 4.1 `src/features/capture/email.ts`: URL check, request, Zod validation, readable errors
- [x] 4.2 Sync: overlap, all pages, oldest first, message id and capture stored together, position moved only on success, pruning
- [x] 4.3 Run on start and resume with the one-minute limit and a single sync at a time
- [x] 4.4 Settings → E-mail capture: connect, test, last sync or error, Sync now, Disconnect
- [x] 4.5 Tell Claude who sent the text, match the own account by direction, and classify e-mails left pending
- [x] 4.6 Several mailboxes: `emailBoxes` table (Dexie v8) with migration test, independent sync, no repeated script
- [x] 4.7 Settings → Bank e-mails: senders, script copied to the clipboard, URL and key per mailbox, info button
- [x] 4.8 Send both files from the phone (share sheet, WhatsApp) to finish on a computer
- [x] 4.9 Limits: 3 Gmail accounts and 3 addresses in each, enforced when saving
- [x] 4.10 Visual setup guide: drawings to step through, opened from the info button and from step 2

## 5. Tests and docs

- [x] 5.1 Vitest: repeated message, several pages, failure midway, invalid item, wrong key, rejected URL, nothing older than the connection
- [x] 5.2 Vitest: `$5,00` and `$40.00` become 500 and 4000 minor units; e-mail samples use invented names and numbers
- [x] 5.3 Update `README.md` and the context in `openspec/config.yaml`
- [x] 5.4 `pnpm check` and `pnpm build`
- [ ] 5.5 Manual test on the phone, in the installed PWA: one payment and one receipt appear once, on the Deuna account
