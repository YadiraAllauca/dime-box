## Context

The pipeline already classifies each capture and stores a validated suggestion: ids are checked against the device and the amount is parsed by our own parser. The missing piece is acting on it.

## Decisions

- **Pure decision function** `autoDecision(suggestion, ctx)` returns `save` (with the transaction input), `dismiss`, or `review` (with a reason). It is unit-tested and the pipeline only executes the result.
- **Thresholds:** save at confidence ≥ 0.8, dismiss non-transactions at ≥ 0.9. Fixed constants for now. The cost of a wrong auto-save is limited by the Undo list and the sparkle marker.
- **Account fallback order:** account named in the message → "default account for captures" setting → first active account.
- **Date:** the date from the message if present, else when it was received.
- **Undo** deletes the transaction and returns the capture to `suggested` with `autoHandled: false`, so it shows up for review instead of being re-saved.
- Budget alerts keep working unchanged, since they watch the data rather than the save path.

## Data leaving the device

Unchanged.

## Risks / Trade-offs

- [Wrong category or amount saved silently] → confidence gate, validation against real ids, sparkle marker, 7-day undo list, normal edit/delete.
- [Duplicate notifications from banks] → to be handled by de-duplication in `add-notification-capture`. Manual pastes are one-off.
