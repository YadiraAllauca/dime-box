## 1. Domain

- [ ] 1.1 `canBeNegative(kind)` and `needsBalanceCheck(account, balance)` in `src/domain/accounts.ts`, with tests for every kind
- [ ] 1.2 `startingBalanceFor(account, currentBalance, realBalance)` in `src/domain/accounts.ts`, with tests (integer minor units)
- [ ] 1.3 `balanceAfter(account, txs, draft, replacingId?)` in `src/domain/ledger.ts`, with tests: expense, transfer out, transfer in, income, edit of an existing transaction

## 2. Overdraw warning

- [ ] 2.1 Inline warning and "Save anyway" label in `TransactionEditor` (new and existing transactions), with component tests
- [ ] 2.2 Same warning in `QuickAddSheet` for expenses and transfers, with a component test
- [ ] 2.3 Test that an automatic save (capture) on an overdrawn cash account still saves

## 3. Accounts

- [ ] 3.1 `AccountForm` rejects a negative starting balance for cash, bank, savings and wallet; test for wallet and card
- [ ] 3.2 "Check balance" pill on the account tile in `AccountsPage`
- [ ] 3.3 "Check balance" note and "Set balance" action in `AccountDetailPage`, saving through `saveAccount`; component test for the 0 / -1200 → 3000 case

## 4. Verify

- [ ] 4.1 `pnpm check` and `pnpm build` pass
