## Why

Reviewing every captured message takes time the user doesn't have, so the inbox piles up and the point of capture is lost. When Claude is confident, the transaction should be saved directly. Only unclear messages should need attention.

## What Changes

- New setting "Save captured transactions automatically", on by default, plus a default account for captures.
- After classification, a capture is saved as a transaction without review when Claude is confident (≥ 0.8), it's an income or expense, the amount is above zero, and a category was identified. The account comes from the message (card digits, bank name) or falls back to the default account.
- Captures that are clearly not transactions (confidence ≥ 0.9), such as OTPs and promotions, are dismissed automatically.
- Everything else stays in the inbox: low confidence, transfers, missing category, and errors.
- The inbox gets "Added automatically" and "Ignored" lists (last 7 days) with Undo/Restore. Undo deletes the transaction and puts the capture back for review.
- Transactions created from captures show a sparkle marker in lists.
- **BREAKING (behavior):** replaces the rule that captured text never becomes a transaction without user confirmation.

Native (Capacitor) code: none.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: auto-save and auto-dismiss by confidence, undo lists, review only for unclear items.

## Impact

- `src/features/capture/*` (decision function, pipeline, inbox UI), `src/db/settings.ts`, settings UI, `TransactionRow`.
- `CaptureItem.autoHandled` flag (captures are not part of backups, so no schema bump).
- Project context and agent notes updated to reflect the new rule.
