## Why

When recording a transaction the user often needs to add up a receipt or split a bill. Switching to another calculator app and back is slow.

## What Changes

- The amount keypad gets + − × ÷ keys and an = key. The big amount shows the live result, and the expression is shown above the keys.
- Amounts are typed cash-register style. After × or ÷ the operand is a whole quantity ("× 3", "÷ 2").
- Math stays in integer minor units (`src/domain/calc.ts`, pure and tested).

## Capabilities

### New Capabilities

### Modified Capabilities
- `ledger`: amount entry supports calculations.

## Impact

`src/domain/calc.ts`, `src/ui/Keypad.tsx`, `TransactionEditor`.
