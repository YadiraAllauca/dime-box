## Context

The PWA has no backend, so an e-mail has nowhere to be delivered. The owner prefers to keep the PWA installed from Chrome, and does not want an hourly Google sign-in.

Checked on 2026-12-07: the owner published a test web app that returned invented data and reported that a `fetch` POST with a string body, run from desktop Chrome, could read the JSON answer. The instructions were to run it on the deployed site. Not checked yet: the same request from the phone, the read-only Gmail scope, and the real HTML of the e-mails.

## Goals / Non-Goals

**Goals:** record Deuna payments and receipts when the app is opened. One setup per Google account, then no prompts in daily use. The phone receives bank messages only.

**Non-Goals:** real-time capture, importing e-mails from before the connection, several script connections, non-Gmail providers, native code, per-bank parsers, and changing the duplicate rule.

## Decisions

- **Apps Script instead of the Gmail API in the browser.** Browser tokens last about an hour and renewing one needs a user action; they would also let the app read the whole mailbox. The script is authorized once by its owner and hands over only what its code selects.
- **Senders live in the script, not in the request.** `SENDERS` is a constant with exact addresses. The app can't send a search query, so a leaked key exposes bank messages, not the mailbox. The script also compares the parsed `From` address exactly, because Gmail search matches loosely.
- **Read-only scope.** `appsscript.json` declares only `gmail.readonly` and the script uses the advanced Gmail service; `GmailApp` would need full mailbox access. If Google rejects this combination, stop and ask the owner before widening the scope.
- **Request.** `POST` to the `/exec` URL with a JSON string body and no custom headers, which avoids a CORS preflight that Apps Script doesn't answer. The body is `{ key, since, pageToken? }`. The key is never in the URL.
- **Response.** `{ ok: true, messages: [{ id, from, receivedAt, text }], nextPageToken? }` or `{ ok: false, error }`. Validated with Zod. Text is plain: the `text/plain` part, otherwise the HTML with markup removed, capped at 4000 characters. Pages hold up to 25 messages.
- **Key.** A `createKey()` function, run once from the editor, generates it and keeps it in Script Properties. Running it again revokes the old one. The key isn't in the code or the repository.
- **URL check.** Only `https://script.google.com/macros/s/<id>/exec` is accepted, so the key can't be sent elsewhere by a typo.
- **Sync position.** Connecting sets `emailConnectedAt` and `emailSyncedAt` to now. Each sync asks for messages since `emailSyncedAt` minus one day, but never before `emailConnectedAt`, so older movements already entered by hand are not imported. It collects every page, stores them oldest first, and only then moves `emailSyncedAt` to the time the sync started. A failure leaves it where it was.
- **De-duplication.** `emailSeen` (Gmail message id, `seenAt`) is added in a new Dexie version. The id and the capture are written in one transaction, and classification starts after it commits. Ids older than 7 days are pruned after a successful sync.
- **Several phones.** The script keeps no "delivered" mark; each phone tracks its own position. Two connected phones each import the same movements, as their data is separate.
- **Device-only state.** `emailScriptUrl`, `emailScriptKey`, `emailConnectedAt`, `emailSyncedAt` and `emailSyncError` join `DEVICE_ONLY_SETTING_KEYS`. `emailSeen` stays out of backups, like the capture inbox.
- **Cadence.** On start and on resume, at most once a minute, with one sync at a time. "Sync now" skips the wait. Automatic failures are silent except for the status in Settings.
- **Reading the text.** The existing classifier reads it. `parseAmount()` already handles both `$5,00` and `$40.00`. Claude also gets the sender. The account is matched by its last digits first (origin for payments, destination for receipts), then by an account named after the sender. Each sync also classifies e-mails still pending, such as those that arrived before the API key was added.

## Data leaving the device

- To Google: the key and a date, sent to the owner's own script. The e-mails are already in that Google account.
- To Claude: the text of the matched e-mails, only under the existing classification settings. It includes the sender, counterparty names and masked account numbers. The sender (app name or address) is now sent for notifications too. Text is capped and stripped of markup.

## Risks / Trade-offs

- [The web app must be open to "Anyone"] → the random key is the only protection. It is two random UUIDs (244 random bits), compared before Gmail is touched, and can be replaced by running `createKey()`.
- [The key is stored unencrypted in IndexedDB] → same exposure as the Anthropic key; it only gives access to the bank messages.
- [Two real payments of the same amount within a day] → the existing guard sends the second one to review as "Possible duplicate". It isn't lost. Using the transaction number to tell them apart can be a later change.
- [A top-up from another own account looks like income] → the existing transfer rules merge both sides only when both are captured. With Deuna alone, the owner corrects it.
- [A Deuna-to-Deuna receipt may not send an e-mail] → checked with a real payment before the guide promises it.
- [The bank changes its sender or layout] → a new sender needs a script edit; a layout change is usually absorbed by Claude, otherwise the capture waits for review.
- [A forged sender] → Gmail's own filtering applies, spam and trash are excluded, and automatic saves can be undone for 7 days.

## Migration Plan

Add the next Dexie version with `emailSeen` and an empty upgrade; existing rows don't change. To roll back, the owner taps Disconnect and archives the deployment.
