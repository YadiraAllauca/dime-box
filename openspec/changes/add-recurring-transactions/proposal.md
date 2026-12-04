## Why

Rent, subscriptions and loan payments repeat on a schedule and often stop on a known date (the last installment). Today each one has to be typed again every time.

## What Changes

- A "Recurring" screen (from Settings) where the user sets up a recurring expense, income or transfer by hand: amount, category (or destination account for a transfer), account, an optional name, how often (every day, week, month or year), a start date and an optional end date.
- The app creates each occurrence as a normal transaction when its date arrives. There is no backend, so occurrences are created the next time the app is opened, catching up on any that were missed.
- The screen lists the schedules with their next date, and lets the user edit or delete them. Deleting keeps the transactions already created.
- The transaction form is not changed.
- Backups include the schedules.

Plain web code only; no native (Capacitor) code. No notifications in this change.

## Capabilities

### New Capabilities

- `recurring-transactions`: schedules that create an expense, income or transfer every day, week, month or year from a start date until an optional end date.

### Modified Capabilities

- `data-backup`: backups include recurring schedules.
- `accounts`: deleting an account also moves or deletes its recurring schedules.

## Impact

- `src/domain/recurring.ts` (new, pure, tested), `src/domain/types.ts`.
- `src/db/db.ts`: new Dexie version 2 with a `recurring` table and a migration test.
- `src/db/repo.ts`, `src/db/backup.ts`, `src/db/hooks.ts`.
- New `src/features/recurring/RecurringPage.tsx`, `src/app/Layout.tsx`, `src/app/router.tsx`, Settings link, repeat icon in `TransactionRow`.
