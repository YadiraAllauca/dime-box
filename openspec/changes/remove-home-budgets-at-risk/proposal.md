## Why

Home repeats budget status that already lives in the Budgets tab, and pushes the transaction list down.

## What Changes

- Remove the "Budgets at risk" card from Home. Budget status is shown only in the Budgets tab.
- Unchanged: in-app budget alerts, phone notifications, and the badge on the Budgets tab.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `budgets`: the at-risk overview no longer includes a list on the home screen.

## Impact

- `src/features/home/HomePage.tsx`.
