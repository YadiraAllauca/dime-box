## Context

No backend exists, so receiving e-mail (forwarding rules, IMAP push) has nowhere to land. Any e-mail reading must happen on the phone.

## Goals / Non-Goals

**Goals:** catch e-mail-only receipts with the least setup and the narrowest access.
**Non-Goals:** non-Gmail providers in this change (IMAP would require storing a mail password on the device), and real-time push.

## Decisions

- **Tier 1 first.** Allowlisting Gmail in the notification capture covers most cases with zero extra permissions. Gmail captures map to `origin: email` and `sourceApp: com.google.android.gm`.
- **Tier 2 uses Gmail's search query, not inbox scanning.** Only messages matching the user's query are fetched (`users.messages.list?q=` then `messages.get?format=full`). The body is converted from HTML to text and capped at 4000 characters.
- **Sync cadence:** on app open/resume, at most every 15 minutes. No background job in this change.
- **De-dup:** store processed Gmail message ids in a new `emailSeen` table (Dexie v2 migration).
- **OAuth on Android** via a maintained Capacitor Google sign-in plugin (chosen at implementation time after checking maintenance and Capacitor 9 support), requesting only `gmail.readonly`. Tokens stay on the device.

## Data leaving the device

Tier 2 adds Google API calls made from the device, with the user's own token. E-mail text is sent to Claude only for matching messages, as today.

## Risks / Trade-offs

- [`gmail.readonly` is a restricted scope] → fine for personal use in OAuth "Testing" mode with up to 100 test users. Refresh tokens in Testing mode expire after 7 days, so the user re-signs in weekly. This is why tier 2 stays optional.
- [HTML-heavy receipts] → strip markup and send plain text. Claude handles noisy text well.
