## Why

Speech recognition listens in a single language. The user dictates in both Spanish and English, and on a Spanish phone English phrases are transcribed badly.

## What Changes

- ES / EN toggle on the voice screen. It is remembered in the `voiceLanguage` setting; empty means the phone's language.
- The phone's region is kept when it matches (es-PE, en-GB); otherwise es-419 or en-US.
- Switching while listening restarts recognition in the new language.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: voice entry language choice.

## Impact

`src/features/voice/*`, `src/db/settings.ts`.
