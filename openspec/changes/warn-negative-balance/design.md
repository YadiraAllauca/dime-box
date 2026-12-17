## Context

A balance is derived: starting balance plus the effect of every transaction (`accountBalance` in `src/domain/ledger.ts`). Nothing limits it. The account kinds are `cash`, `bank`, `card`, `savings`, `wallet`, `other` and the internal `loan`.

A negative balance on cash or a wallet means the record is incomplete, not that the transaction is wrong. So the app warns and never refuses.

## Goals / Non-Goals

**Goals:**
- Tell the user, at the moment of a manual entry, that an account would go below zero.
- Make an account that is already below zero easy to spot and easy to correct.
- Stop new impossible starting balances.

**Non-Goals:**
- Blocking any transaction, manual or automatic.
- Warnings in automatic flows, or in the loan, debt and card payment forms. They can reuse `balanceAfter` later.
- Fixing existing data. An account that already has a negative starting balance keeps it until the user edits it.

## Decisions

- **Which kinds.** `canBeNegative(kind)` is true for `card`, `other` and `loan`, false for `cash`, `wallet`, `savings` and `bank`. A bank overdraft exists but is rare; a warning costs one glance. `other` is unknown, so it stays quiet.
- **Warning, not a dialog.** The editor shows an inline note ("Cash would go to -$12.00") above the save button, and the button reads "Save anyway". A `confirm()` was the alternative; it interrupts and does not fit an existing transaction, which saves itself on every change. The inline note works in both modes: when editing, it only informs ("Cash is now at -$2.00"). The quick-add sheet has no form of its own; "Type it" opens this editor.
- **Which account is checked.** Only the account the money leaves: `accountId` of an expense or a transfer. Income and the receiving side of a transfer never lower a balance.
- **Projected balance.** `balanceAfter(account, txs, draft, replacingId?)` returns the balance of `account` over all transactions, leaving out `replacingId` (the transaction being edited) and adding the draft. `overdrawAfter` wraps it and returns the account and balance only when the result is below zero and the kind can't be negative. It uses the whole ledger, the same number the account detail shows, not the balance at the draft's date.
- **Already negative.** The warning still shows when the account was below zero before the draft: the note is about the result.
- **"Check balance".** `needsBalanceCheck(account, balance)` is `!canBeNegative(account.kind) && balance < 0`. The accounts list shows a small pill on the tile; the detail shows a note with the "Set balance" action.
- **"Set balance".** The user types the real balance (zero or more). The app moves the starting balance by the difference: `startingBalanceFor(account, currentBalance, realBalance) = initialBalance + (realBalance - currentBalance)`, saved with `saveAccount`. No adjustment transaction: an invented income would distort reports. The same idea as the current balance in CSV import.
- **Starting balance rule.** `AccountForm` rejects a negative starting balance when the kind can't be negative, with the message "This kind of account can't start below zero." It is a form rule only: `saveAccount`, backups and CSV import are untouched, so old backups still restore.

## Risks / Trade-offs

- A real bank overdraft shows a warning and a "Check balance" mark that the user can't dismiss → accepted; it is rare and the mark is true information.
- "Set balance" changes the starting balance, which hides where the gap came from → it is what the user asks for when they don't know the missing movement; if they do, they add it instead.

## Data leaving the device

None.
