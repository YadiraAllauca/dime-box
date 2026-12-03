## Why

The user's history (about two years) is in the "My Money" app. Its .mbak backup is encrypted, but its CSV export can be read.

## What Changes

- Settings → Backup → "Import from My Money (CSV)" opens an import screen.
- The CSV (TIME, TYPE, AMOUNT, CATEGORY, ACCOUNT, NOTES) is parsed and validated with Zod. Lines that can't be read are reported and left out.
- Each My Money account goes to an existing account or a new one. The default is a same-name match, and the most used cash-like account goes to the existing Cash account. New accounts start at a balance of 0, with their kind guessed from the name.
- Categories map to existing ones by name or by known aliases (Food → Food & Dining, Telephone → Phone & Internet, ...). Missing ones are created, and "None" goes to Other.
- Import adds to the existing data in a single Dexie transaction. Rows already present (same date, type, amount and accounts) are skipped, so importing the same file twice adds nothing.

## Capabilities

### New Capabilities

### Modified Capabilities
- `data-backup`: import from My Money CSV.

## Impact

New: `src/domain/myMoneyCsv.ts` (pure, tested), `src/db/importMyMoney.ts`, `src/features/import/ImportMyMoneyPage.tsx`. Changed: router, Settings. `.gitignore` now ignores `*.csv` and `*.mbak`.
