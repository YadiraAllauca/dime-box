## Context

`TransactionsPage` holds the search box, `TypeChips` and `TransactionList`. Home renders the 8 most recent rows and a "See all" link.

## Decisions

- Home replaces its "recent" block with the search box, `TypeChips` and the full `TransactionList` (already grouped by day). "See all" goes away.
- The filter/search predicate moves from the page into `filterTransactions(txs, { type, query }, categoryName)` in `src/domain/ledger.ts`, tested, so Home stays thin.
- `TransactionsPage` is deleted and its tab removed. `/transactions` becomes a redirect to `/` so old bookmarks keep working; `/transactions/:id` (editor) stays.
- Empty states: with no transactions at all, the search and filter are hidden and the existing "No transactions yet" message shows.

## Risks / Trade-offs

- Home renders the whole history, as the Transactions screen did. Acceptable for one person's data.

## Data leaving the device

None.
