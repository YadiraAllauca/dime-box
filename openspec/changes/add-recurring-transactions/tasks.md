## 1. Domain

- [x] 1.1 `Recurring` type and `recurringId` on `Transaction`
- [x] 1.2 `src/domain/recurring.ts`: `occurrenceDate`, `dueOccurrences`, `nextOccurrence`
- [x] 1.3 Tests: each frequency, catch-up, inclusive end date, day-31 months, nothing due, no duplicates

## 2. Persistence

- [x] 2.1 Dexie version 2 with the `recurring` table, and a migration test from version 1
- [x] 2.2 Repo: `saveRecurring`, `deleteRecurring`, `runRecurring`; account deletion moves or deletes schedules; tests
- [x] 2.3 Backup: export, validate and restore schedules; old backups still import; round-trip test

## 3. UI

- [x] 3.1 Recurring screen: list, add/edit form, delete; linked from Settings
- [x] 3.2 Run generation on app open and on return to foreground; repeat icon on rows

## 4. Transfers

- [x] 4.1 Schedules of type transfer (destination account, no category): types, backup schema, repo validation and generation, account deletion, form; tests

## 5. Verify

- [x] 5.1 `pnpm check` and `pnpm build` pass
