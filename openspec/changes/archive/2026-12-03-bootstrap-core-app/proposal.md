## Why

There is no personal money tracker that keeps all data on the phone, works offline, and uses Claude to turn bank notifications into transactions. Dime Box starts with a solid on-device core (ledger, accounts, categories, budgets, reports, backups) and a capture inbox. Native capture sources (notifications, e-mail, widget) build on top of this core in later changes.

## What Changes

- New installable PWA (React + Vite) that also builds as an Android app via Capacitor.
- On-device database (IndexedDB through Dexie), seeded with common categories and a Cash account.
- Record income, expenses and transfers with a numeric keypad, and edit or delete them.
- Accounts with starting balances and live balances; categories the user can add, rename, re-icon and archive.
- Monthly and yearly budgets per expense category, with warnings at 80% and over-limit state.
- Monthly and yearly reports: income, expenses, net, 12-month bars, and a breakdown by category.
- JSON backup export (Android share sheet or download) and validated import that replaces all data.
- Capture inbox: paste text or share it from any Android app; Claude suggests amount, type, payee, category and account; the user reviews before saving.
- Settings: name, currency, Anthropic API key placeholder (stored locally, never exported), model choice, auto-classify toggle.

Native (Capacitor) code: none in this change. The Android project is generated but runs the same web build. Everything here is plain web code.

## Capabilities

### New Capabilities
- `ledger`: transactions (income, expense, transfer) stored in integer minor units, and their effect on balances.
- `accounts`: money containers with starting balance, live balance, card digits and archiving.
- `categories`: default and user-defined income/expense categories.
- `budgets`: spending limits per category and period with progress status.
- `reports`: period totals, monthly series, and category breakdown.
- `data-backup`: export and import of all ledger data as validated JSON.
- `capture-inbox`: intake of external text (paste, share target) into a review queue.
- `ai-classification`: Claude-based extraction of a transaction from captured text.
- `installable-app`: PWA installability, offline use, update prompt, persistent storage.

### Modified Capabilities

## Impact

- New repo: `src/` (domain, db, features, ui), `public/` icons, `android/` Capacitor project.
- Dependencies: react, react-router, dexie, zod, date-fns, lucide-react, @anthropic-ai/sdk, @capacitor/*, vite-plugin-pwa, tailwindcss.
- External calls: only `api.anthropic.com`, and only when the user has entered an API key.
