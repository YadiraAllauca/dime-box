## Why

The user's history (about two years) is in another finance app, which can export it as CSV.

## What Changes

- Settings → Backup → "Import from CSV" opens an import screen.
- The CSV (TIME, TYPE, AMOUNT, CATEGORY, ACCOUNT, NOTES) is parsed and validated with Zod. Lines that can't be read are reported and left out.
- Each account in the file goes to an existing account or a new one. The default is a same-name match, and the most used cash-like account goes to the existing Cash account. New accounts start at a balance of 0, with their kind guessed from the name.
- Categories map to existing ones by name or by known aliases (Food → Food & Dining, Telephone → Phone & Internet, ...). Missing ones are created, and "None" goes to Other.
- Import adds to the existing data in a single Dexie transaction. Rows already present (same date, type, amount and accounts) are skipped, so importing the same file twice adds nothing.

## Capabilities

### New Capabilities

### Modified Capabilities
- `data-backup`: import from CSV.

## Impact

New: `src/domain/csvImport.ts` (pure, tested), `src/db/importCsv.ts`, `src/features/import/ImportCsvPage.tsx`. Changed: router, Settings.
