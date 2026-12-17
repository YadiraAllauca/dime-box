## Why

Editing a transaction and then pressing "Save changes" is too much friction for small corrections.

## What Changes

- An existing transaction saves every complete change as it is made. The "Save changes" button is gone.
- The amount is saved when the keypad is closed, not on each key.
- Incomplete or invalid changes (no category, no destination account, amount 0) are not saved.
- New transactions keep their save button.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `ledger`: edits to an existing transaction are saved automatically.

## Impact

- Edited: `src/features/transactions/TransactionEditor.tsx`, with a test.
