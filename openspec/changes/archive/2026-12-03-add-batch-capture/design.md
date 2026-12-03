## Context

MacroDroid has a notification trigger, global string variables, Quick Settings tile and home-screen shortcut triggers, and an "Open website" action. One macro appends `[notification title]: [notification text] ~~~` to a variable. A second macro, started by the tile, opens `<app>/capture/batch#<variable>` and clears the variable.

## Decisions

- **Fragment rather than query string:** no encoding is needed from MacroDroid, and the text never reaches the hosting server or its logs. The page clears the fragment with `history.replaceState` after reading it, so a reload doesn't ingest twice (plus a ref guard for StrictMode).
- **Separator `~~~`:** URLs drop newlines, and the separator is unlikely to appear in bank text.
- **Lenient decoding:** try `decodeURIComponent`, and fall back to the raw text when it contains a stray `%` (e.g. "50% off").
- **Limits:** at most 50 messages per batch, and each one is validated by the existing intake schema (3 to 4000 characters).
- **De-duplication:** by trimmed text, within the batch and against captures received in the last 7 days. Banks sometimes repost the same notification.
- Origin is `notification`.

## Risks / Trade-offs

- [MacroDroid menu names change between versions] → the guide describes intent, not pixel paths. The user verifies it on the phone.
- [Opening the app interrupts the user] → it only happens when the user taps the tile.
