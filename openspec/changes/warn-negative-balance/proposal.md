## Why

Cash, a wallet like De Una, a savings account or a bank account can't hold less than zero in real life. Today the app lets any of them go negative without a word, so a missing income, a wrong account or a wrong starting balance goes unnoticed. The owner wants to be told, not stopped: the expense did happen, so it must still be saved.

## What Changes

- The transaction editor (where the quick-add sheet's "Type it" leads) shows a warning when a manual expense or transfer would leave a cash, wallet, savings or bank account below zero. The save button reads "Save anyway". Nothing is blocked.
- Automatic flows (capture inbox, e-mail capture, voice, recurring, CSV import) save as they do today, with no warning and no block.
- An account of those kinds with a negative balance is marked "Check balance" in the accounts list and in its detail, with a "Set balance" action that takes the real balance and corrects the account.
- The account form rejects a negative starting balance for cash, wallet, savings and bank accounts. Card and "other" accounts keep allowing it.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `accounts`: a negative starting balance is allowed only on card and other accounts; accounts that can't be negative are flagged when they are, and their balance can be set to the real one.
- `ledger`: a manual expense or transfer that would overdraw an account shows a warning before it is saved.

## Impact

- `src/domain/accounts.ts`: `canBeNegative`, `needsBalanceCheck`, `startingBalanceFor` with tests.
- `src/domain/ledger.ts`: `balanceAfter`, `overdrawAfter` with tests.
- `src/features/transactions/TransactionEditor.tsx`: the warning.
- `src/features/accounts/AccountForm.tsx`, `AccountsPage.tsx`, `AccountDetailPage.tsx`: the starting balance rule, the "Check balance" mark and "Set balance".
- No Dexie schema change, no backup format change.
