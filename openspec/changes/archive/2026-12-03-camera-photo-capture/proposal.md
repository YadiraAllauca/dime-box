## Why

Besides screenshots, the user wants to photograph paper receipts or another screen, straight from the camera.

## What Changes

- A "Take a photo" option opens the rear camera through a file input with `capture="environment"`. It appears as a camera button on Home and as a second big button on the image screen.
- Photos are stored as captures with origin `photo` and go through the same pipeline: downscaling, extraction, auto-save and the result screen.
- Classification rule: a purchase receipt or invoice is one movement with its total, never one per line item. Movement lists in bank apps are still one item per row.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: camera photos as an image source.
- `ai-classification`: receipt total rule.

## Impact

`useScreenshotPicker` (camera input), `ScreenshotPage`, `HomePage`, `ingestImage(origin)`, `CaptureOrigin`, classifier prompt.
