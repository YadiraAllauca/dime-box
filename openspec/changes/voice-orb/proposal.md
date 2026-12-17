## Why

Voice entry opens a full screen: picking Voice in the quick add sheet leaves the page the user was on, just to say one sentence. It should feel like a quick gesture over the current page.

## What Changes

- Voice entry becomes a floating mic ("orb") over the current page instead of a screen. It listens as soon as it opens and shows the transcript above the mic, with the ES / EN toggle and Close next to it.
- After speaking, the orb turns into a small card at the bottom: "Analyzing…", then every resulting transaction with Edit / Undo (and Undo all), the account question when one is needed, plus "Say another" and "Done".
- When everything said was saved and nothing needs a decision, the card closes by itself after a few seconds unless the user touches it. It also closes on Done, Close or Back, but not on a tap outside, so a stray touch never cuts a sentence short. Closing while listening records nothing.
- The `/voice` address (app icon shortcut) opens Home with the orb already listening. The voice screen is removed.
- Without speech recognition the same card offers a text box.

All of it is plain web code; no native (Capacitor) code. Nothing new leaves the device: as before, only the transcript is sent to Claude.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: voice entry is an overlay on the current page, not a screen.

## Impact

`src/features/voice/*` (`VoicePage` replaced by `VoiceOrb`), `src/app/Layout.tsx`, `src/app/router.tsx`, `src/features/home/QuickAddSheet.tsx`, `src/features/capture/CaptureOutcome.tsx`, `src/features/capture/pipeline.ts`.
