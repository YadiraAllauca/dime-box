## Why

The user dictates several movements at once ("25 on lunch with the visa, 10 on a taxi in cash, and I got paid 500"), across different accounts. Today a text capture yields a single transaction, and transfers always wait for review.

## What Changes

- Text captures (voice, paste, share) are extracted like screenshots: a list of transactions. Each becomes its own capture, linked to the original by `groupId`, and follows the auto-save rules.
- A single-transaction message keeps its original text. With several, each capture gets its own line.
- The model also returns `to_account_id`. A confident transfer between two different, existing accounts is saved automatically. Without both accounts, it still waits for review.
- The voice screen shows every result of the sentence, with Undo each and Undo all.

## Capabilities

### New Capabilities

### Modified Capabilities
- `ai-classification`: list extraction for text too; destination account for transfers.
- `capture-inbox`: multi-transaction captures; transfer auto-save; grouped voice results.

## Impact

`classifier.ts` (single `extractTransactions`), `pipeline.ts`, `autoDecision.ts`, `VoicePage`, `CaptureItem.groupId`, `CaptureSuggestion.toAccountId`.
