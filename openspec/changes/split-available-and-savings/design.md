## Context

`useBalances()` returns per-account balances and a single total. Accounts already have a `kind`, and `savings` is one of the kinds. The user wants to know how much money is liquid versus set aside for goals.

## Goals / Non-Goals

**Goals:**
- Show Available vs Savings with no new settings and no new data.
- Keep the total balance as the headline number.

**Non-Goals:**
- Savings goals with targets, progress bars or deadlines.
- A per-account "exclude from available" flag. Changing an account's kind to Savings is enough.

## Decisions

- **Group by kind.** `kind === 'savings'` means Savings; everything else means Available. Using the existing field avoids a Dexie migration and a backup schema change. Alternative considered: a new boolean on the account. Rejected because it duplicates what `kind` already says.
- **Credit cards stay in Available.** A card balance is usually negative (debt that will be paid from spendable money), so counting it gives a truthful "what I can really spend" figure.
- **Pure function** `splitBalances(accounts, byAccount)` in `src/domain/ledger.ts` returns `{ available, savings, total }`. `useBalances` calls it. Components only render.
- **UI.** Home: a single line under the big total, `Available 1,200.00 · Savings 500.00`, using small tabular figures; omitted when there are no savings accounts. Wallet: the header card shows the same two figures; the list becomes two sections with a heading and subtotal. Savings section is omitted when empty.

## Risks / Trade-offs

- Users with a savings account they do spend from will see it as Savings → they can change its kind. Acceptable for a one-person app.

## Data leaving the device

None. The change is local display logic only.
