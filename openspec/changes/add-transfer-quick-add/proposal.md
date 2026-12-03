## Why

Home only offers Expense and Income. Moving money between accounts (for example, to a savings account) means going to the full editor, and photo, screenshot and voice aren't offered for transfers even though Claude already reads transfers.

## What Changes

- Home shows three actions: Expense, Income and Transfer.
- Transfer opens the same quick add sheet: type it (the keypad in transfer mode), Photo, Screenshot and Voice.
- Photo, Screenshot and Voice behave exactly as today: Claude decides the type, and a transfer is saved automatically only when both accounts are recognized (`autoDecision()`), otherwise it waits for review.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `capture-inbox`: the quick add sheet can also be opened from a Transfer action.

## Impact

- `src/features/home/HomePage.tsx`, `src/features/home/QuickAddSheet.tsx`. No data, AI or backup changes.
