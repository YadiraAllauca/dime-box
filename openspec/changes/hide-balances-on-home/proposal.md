## Why

The total balance is the least useful number day to day (Available is what matters), and balances are visible to anyone looking at the phone.

## What Changes

- On Home, when there are savings accounts, the total balance becomes a small line and Available / Savings become the large figures.
- An eye button next to "Total balance" hides or shows the balance amounts on Home (total, Available, Savings). The choice is remembered on that phone.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `accounts`: balances on Home can be hidden.

## Impact

- `src/features/home/HomePage.tsx`, `src/db/settings.ts` (new device-only `hideBalances` setting, not included in backups).
