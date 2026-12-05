## Decisions

- Current balance: starting balance = typed balance − net of every movement on the target account (already there + planned). New accounts get it on creation; existing ones are updated inside the same atomic import. Computed in `planCsvImport` (pure).
- No Dexie schema change.

## Data leaving the device

None.
