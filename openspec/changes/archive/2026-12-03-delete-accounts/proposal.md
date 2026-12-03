## Why

Accounts can only be archived. The user wants to remove accounts for good, for example test accounts or duplicates.

## What Changes

- "Delete account" on the edit screen.
- If the account has no transactions, it is deleted after confirming.
- If it has transactions, the user chooses: move them to another account (the default) or delete them too.
- When moving, a transfer between the deleted account and the target would point from an account to itself, so it is removed; it netted to zero for the merged account.
- The last remaining account can't be deleted.
- If the default capture account is deleted, that setting resets.

## Capabilities

### New Capabilities

### Modified Capabilities
- `accounts`: permanent deletion.

## Impact

`src/db/repo.ts` (`deleteAccount`, in one Dexie transaction), `AccountForm`.
