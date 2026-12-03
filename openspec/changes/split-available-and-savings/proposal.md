## Why

The app shows one "Total balance", which mixes money that can be spent today with money set aside in savings or goal accounts. The user can't tell at a glance how much is really available.

## What Changes

- Split the total balance into two figures: **Available** (spendable money) and **Savings** (money set aside).
- Accounts of kind `savings` count as Savings. Every other non-archived account counts as Available, credit cards included (a card's negative balance lowers Available).
- Home shows Available and Savings under the total balance. The Savings figure is hidden when there are no savings accounts.
- Wallet shows the same split on its header card and groups the account list into "Available" and "Savings" sections.
- No data model change: the existing account kind decides the group. No migration.

All of this is plain web code; no native (Capacitor) code is needed.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `accounts`: the total balance is broken down into Available and Savings, and the account list is grouped by them.

## Impact

- `src/domain/ledger.ts`: new pure function to split balances by group, with tests.
- `src/db/hooks.ts`: `useBalances` also returns `available` and `savings`.
- `src/features/home/HomePage.tsx`, `src/features/accounts/AccountsPage.tsx`: UI.
- Backups, AI and capture are not affected.
