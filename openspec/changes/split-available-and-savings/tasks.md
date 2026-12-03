## 1. Domain

- [x] 1.1 Add `splitBalances(accounts, byAccount)` to `src/domain/ledger.ts` returning `{ available, savings, total }` in minor units
- [x] 1.2 Tests in `src/domain/ledger.test.ts`: savings vs other kinds, negative card balance, transfer to savings keeps the total, no savings accounts

## 2. Data hook

- [x] 2.1 `useBalances` returns `available`, `savings` and `hasSavings` alongside `total`

## 3. UI

- [x] 3.1 Home: show Available and Savings under the total balance when there are savings accounts
- [x] 3.2 Wallet: show the split on the header card and group the account list into "Available" and "Savings" sections with subtotals

## 4. Verify

- [x] 4.1 `pnpm check` and `pnpm build` pass
