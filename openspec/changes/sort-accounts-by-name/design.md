## Decisions

- Sort once in `useAccounts`, so Home, Accounts and every picker follow it. `Intl.Collator` with `sensitivity: 'base'` and `numeric: true`; equal names fall back to the oldest first.
- Forms used `accounts[0]` as their default. They now use `oldestAccount`, so the default does not change with the new order. Capture fallbacks (`fallbackAccount`) already sort by age on their own.

## Data leaving the device

None.
