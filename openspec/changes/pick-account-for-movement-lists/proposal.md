## Why

A screenshot of a bank's movements list often doesn't say which account it belongs to. Today every row is saved silently on the default capture account or Cash, and the owner has to undo or edit them one by one.

## What Changes

- When a photo or screenshot holds several movements and some name no account, the app asks for the account once, before saving those movements.
- The question appears on the result screen and, for shared images or when the user leaves without answering, in the inbox.
- "Review one by one" skips the question and sends the movements to normal review.
- Single movements (receipts), text and voice work as before.

Plain web code only; no native (Capacitor) code.

## Capabilities

### New Capabilities

_None._

### Modified Capabilities

- `capture-inbox`: movement lists without an account wait for the user to choose one.

## Impact

- New: `src/features/capture/AccountPrompt.tsx` with tests.
- Edited: `autoDecision.ts` (`rowsMissingAccount`), `pipeline.ts` (`assignAccount`, `reviewOneByOne`), `CaptureOutcome.tsx`, `CapturePage.tsx`, `CaptureItem` in `src/domain/types.ts`.
