## Why

Adding a screenshot takes several taps through the inbox, while voice has a direct button. Captures without a clear category wait for review even when amount and type are clear, which defeats auto-save.

## What Changes

- A camera/gallery button on Home, next to the mic, opens the image picker directly. After picking, a result screen (`/screenshot/:id`) shows every transaction found, with Edit, Undo and Undo all. This is the same result view as voice, extracted into a shared component.
- `/screenshot` (app-icon shortcut "Add screenshot") shows a single pick button. Browsers only open the picker after a tap, so it can't open by itself. Pasting an image also works there.
- Auto-save: when no valid category is identified for an income or expense, use the "Other" category of that kind ("Other Expense" / "Other Income", matched by name) instead of waiting for review. If no such category exists, it still waits.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: direct screenshot entry; "Other" fallback category in auto-save.
- `installable-app`: screenshot shortcut.

## Impact

`HomePage`, the new `ScreenshotPage`, a shared `CaptureOutcome` (moved from `VoicePage`), `autoDecision` (`fallbackCategoryIds`), `pipeline`, manifest shortcuts.
