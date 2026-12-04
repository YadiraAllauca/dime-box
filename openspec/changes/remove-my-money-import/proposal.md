## Why

The My Money CSV import was a one-time migration tool. The history is already in the app, and the option is no longer wanted in Settings.

## What Changes

- **BREAKING** Remove "Import from My Money (CSV)" from Settings, its screen (`/settings/import`) and its code.
- Backup export and import are unchanged.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `data-backup`: the "Import from My Money" requirement is removed.

## Impact

- Deleted: `src/features/import/ImportMyMoneyPage.tsx`, `src/db/importMyMoney.ts`, `src/domain/myMoneyCsv.ts` and their tests.
- Edited: `src/app/router.tsx`, `src/features/settings/SettingsPage.tsx`, `README.md`.
- Data already imported stays as it is.
