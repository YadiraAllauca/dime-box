## Why

With many accounts, a list in creation order is hard to scan. The owner wants accounts in alphabetical order.

## What Changes

- Every account list and picker shows accounts in alphabetical order (case and accents ignored, numbers in numeric order).
- The account a new form starts with stays the oldest one (usually "Cash"), not the first name in the list.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `accounts`: accounts are listed alphabetically.

## Impact

- New: `src/domain/accounts.ts` (`sortAccountsByName`, `oldestAccount`) with tests.
- Edited: `src/db/hooks.ts` (`useAccounts`), and the default account in `TransactionEditor`, `CapturePage`, `RecurringPage`, `LoanForm`, `LoanDetailPage`.
