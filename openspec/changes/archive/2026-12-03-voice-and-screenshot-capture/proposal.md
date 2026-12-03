## Why

MacroDroid meant installing and configuring a second app on every phone, so the user dropped it. Recording should be quick without copying text: speak a sentence, or drop a screenshot of a bank notification or of a bank app's movement list.

## What Changes

- **BREAKING:** remove the MacroDroid batch intake (`/capture/batch`, the settings card, the guide).
- **Voice entry** at `/voice`, reachable from a microphone button on Home and from an app-icon shortcut (which can be dragged to the home screen). It uses the browser's speech recognition in the phone's language. The transcript goes through the normal pipeline, and the result is shown with Undo.
- **Screenshot capture** in the inbox: pick an image or paste one. The image is downscaled on the device and sent to Claude, which extracts every transaction it sees. Each one becomes its own capture and follows the auto-save rules.
- **Duplicate guard:** auto-save sends a capture to review when a transaction with the same type and amount exists within one day. This matters most for screenshots of lists that include already-recorded movements.
- Classification gets today's date, so it can resolve "yesterday" or dates without a year. Date-only results are read as local dates.

Native code: none. A real home-screen widget needs native code and stays out of scope; the shortcut is the closest web equivalent.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: remove batch intake; add voice and screenshot intake; duplicate guard in auto-save.
- `ai-classification`: image extraction (many transactions), spoken text, today's date.
- `installable-app`: voice shortcut.

## Impact

- `src/features/ai/classifier.ts`, `src/features/capture/*`, the new `src/features/voice/`, `autoDecision`, Home, router, PWA manifest.
- `CaptureItem.image?: Blob` and new origins `voice` and `screenshot`. Captures are not in backups and the field isn't indexed, so there's no Dexie version bump.
