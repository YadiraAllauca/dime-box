## 1. Domain

- [x] 1.1 `groupByDay` and `dayLabel` in `src/domain/dayGroups.ts`
- [x] 1.2 Tests: grouping keeps input order; net = income − expenses in minor units; transfers count as zero; transfers-only day has no total; labels for today, yesterday, this year, another year

## 2. UI

- [x] 2.1 `TransactionList`: group the whole list, then cut to the rows drawn; left-aligned heading with the net total on the right
- [x] 2.2 `TransactionRow`: remove the date from the second line; omit the line when empty
- [x] 2.3 Component test: a day split across the first page still shows its full total

## 3. Verify

- [ ] 3.1 Look at Home, account detail, budget detail, temporary budget detail and debt detail
- [x] 3.2 `pnpm check` and `pnpm build` pass
