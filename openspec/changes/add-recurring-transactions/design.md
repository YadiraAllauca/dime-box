## Context

The app has no backend and no background jobs. An earlier attempt put a "Repeat" field in the transaction form; the owner prefers a separate, explicit setup screen.

## Goals / Non-Goals

**Goals:** one simple form to set up a recurring expense or income with start and end dates; never duplicate; never lose an occurrence.

**Non-Goals:** custom intervals (every 2 weeks), reminders/notifications, "ask before saving", changing a schedule's start date after it is created.

## Decisions

- **New table `recurring`** (Dexie version 2, key `id`). A schedule stores the template (type, amount, account, and category or destination account), an optional name (`payee`; written as the note on transfers), `frequency` (`daily | weekly | monthly | yearly`), `startDate`, optional `endDate` (end of that day, inclusive) and `generated`, the count of occurrences already created.
- **Occurrence k = start + k periods**, computed from the start date with date-fns (`addDays/addWeeks/addMonths/addYears`). Anchoring on the start avoids drift (31 Jan → 28 Feb → 31 Mar). A counter instead of a "next date" makes "created only once" a simple comparison, and is why the start date is fixed after creation.
- **Dates only.** The form asks for days, not times; occurrences are dated at 12:00 local time of their day so they sort sensibly and survive DST changes.
- **Pure domain** in `src/domain/recurring.ts`: `occurrenceDate`, `dueOccurrences(rule, now)`, `nextOccurrence(rule)`. Tested with Vitest.
- **Generation** `runRecurring()` in `src/db/repo.ts` runs in one Dexie transaction over `recurring` + `transactions` + `accounts`: creates the due transactions and bumps `generated`. Called from `Layout` on mount and on `visibilitychange`, and after saving a schedule. A schedule whose account no longer exists is skipped. At most 1,000 occurrences per schedule per run (a daily schedule back-dated by years stays bounded).
- **Created transactions** are normal rows with `source: 'manual'` plus an optional `recurringId`. No new `source` value, so older app versions can still read new backups.
- **Backup:** `data.recurring` is optional on import (defaults to empty) so existing backup files stay valid; `BACKUP_VERSION` stays 1. `generated` travels with the schedule, so a restored phone doesn't recreate past occurrences.
- **UI:** `/recurring` shows the list and an inline form (same pattern as Budgets and Categories). The amount is typed in a decimal field and parsed with `parseAmount` into minor units.

## Risks / Trade-offs

- Occurrences appear only when the app is opened → balances between visits don't include them. Acceptable without a backend; they are back-dated correctly.
- A start date far in the past creates all the missed occurrences at once → the form says how the start date works; they are ordinary transactions and can be deleted.

## Data leaving the device

None.
