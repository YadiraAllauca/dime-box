## Why

When a loan is added to Debts, part of it has usually been paid already, and those payments are in the app as plain expenses. There is no way to count them toward the debt: "Record payment" creates a second expense, which doubles the spending in reports and lowers the account balance twice.

## What Changes

- A debt is entered as the amount borrowed and the day it was borrowed. The app works out what is still owed from the payments and the interest, as it already does.
- The debt screen gets "Link existing payments": a searchable list of expenses, the likely payments first, where several can be picked and linked at once. Before linking, it says what will be owed afterwards.
- Linking changes nothing else on the expense: amount, account, category and date stay.
- Linking a payment made before the borrowed date moves that date back, and says so first.
- A payment can be unlinked from its transaction screen. The expense stays.

Plain web code only; no native (Capacitor) code. Linking automatically, without the user picking, is out of scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `debts`: entered from the amount borrowed; existing expenses can be linked and unlinked. Builds on the `add-debts` change, so archive that one first.

## Impact

- Data: no schema change. Uses the existing `debtId` on transactions.
- Domain: `src/domain/debts.ts` (likely payments, effect of linking, start date compared by day), tests.
- Repo: `linkDebtPayments`, `unlinkDebtPayment`.
- UI: `src/features/debts/` (link form, detail, form labels), transaction editor.
