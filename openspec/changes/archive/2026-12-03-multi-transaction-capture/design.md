## Decisions

- **One extraction call for both inputs:** `extractTransactions({ text } | { image })` returns `{ line, suggestion }[]`. An empty list means "no transaction", which becomes a non-transaction suggestion (confidence 0.95) and is dismissed automatically when auto-save is on, with Restore available. This replaces the old per-item `is_transaction` gate for the "not money" case.
- **Grouping:** siblings carry `groupId` (the original capture's id) and the same `receivedAt`. The voice screen loads them by the indexed `receivedAt` and filters by group, so no index change is needed.
- **Transfers:** `autoDecision` saves one when confidence ≥ 0.8, the amount is above zero, both accounts exist and are active and different, and the duplicate guard passes. No category is involved.
- **Order** is kept, so the duplicate guard sees earlier siblings.
