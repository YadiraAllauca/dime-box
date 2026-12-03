## Why

Some banks and online stores only send e-mail receipts, with no push notification. Those purchases should reach the review inbox too.

## What Changes

Two tiers, cheapest first:

1. **Gmail notifications (no new permissions).** Once `add-notification-capture` lands, the user can allowlist the Gmail app. Gmail's notification carries the sender, subject and a snippet, which usually include the amount. Captures from Gmail are tagged `origin: email`.
2. **Gmail API (optional, opt-in).** Sign in with Google on the device, using the `gmail.readonly` scope. Periodically fetch messages matching a user-defined query (e.g. `from:(alerts@mybank.com OR receipts@store.com) newer_than:7d`), extract plain text, and ingest each one with `origin: email` and its Gmail message id for de-duplication.

Sharing an e-mail to Dime Box already works through the share target, as a manual fallback.

Native (Capacitor) code: tier 1 none (it reuses the notification plugin). Tier 2 needs a Google sign-in plugin for the OAuth token on Android; the Gmail REST calls are plain web code.

## Capabilities

### New Capabilities
- `email-capture`: ingesting bank and store e-mails into the capture inbox, via Gmail notifications or the Gmail API.

### Modified Capabilities

## Impact

- Depends on `add-notification-capture` for tier 1.
- Tier 2: a Google Cloud project with an OAuth client (Android type), `gmail.readonly` consent in "Testing" mode with the user's accounts as test users, plus a settings UI for the sign-in and search query.
