## Why

The user wants bank notifications captured without copying text and without native code. MacroDroid, a free Android automation app, can collect notification text and open a URL from a Quick Settings tile or home-screen widget. Dime Box only needs a web entry point that takes several messages at once.

## What Changes

- New route `/capture/batch#<messages>`. It takes messages separated by `~~~` from the URL fragment. The fragment is never sent to the server and needs no URL encoding, so `&`, `?` and `#` in the text are safe.
- Each message goes through the normal pipeline (classification, auto-save rules). Exact duplicates within the batch, and of captures from the last 7 days, are skipped.
- A summary screen shows the counts live (saved / to review / ignored / failed) with a button to the inbox.
- Settings shows the URL to use in MacroDroid with a copy button. `docs/macrodroid.md` walks through the two macros.

Native (Capacitor) code: none. Works with the installed PWA (Chrome on Android), which must be served over HTTPS.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: batch intake from automation apps.

## Impact

- `src/features/capture/batch.ts` (pure parser), `BatchCapturePage`, router, settings card, docs.
