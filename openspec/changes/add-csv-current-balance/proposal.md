## Why

A CSV export has movements but no starting balances, so imported accounts end at the wrong balance unless each starting balance is fixed by hand.

## What Changes

- The CSV import is available again in Settings → "Import from CSV" (`/settings/import`).
- New: an optional "current balance" per account in the file. The import sets the target account's starting balance so it ends at that amount. With the same file again, it only sets balances.
- The internal loan account is never offered as a target (`useAccounts` already hides it).

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `data-backup`: "Import from CSV" gains the optional current balance per account.

## Impact

- `src/domain/csvImport.ts`, `src/db/importCsv.ts`, `src/features/import/ImportCsvPage.tsx` and their tests.
- Edited: `src/app/router.tsx`, `src/features/settings/SettingsPage.tsx`, `README.md`.
