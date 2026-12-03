## Why

The user wants app-icon shortcuts that go straight to the camera, like "New expense" and "New income". A file input can't open the system camera without a tap inside the page, so the shortcut needs an in-app camera.

## What Changes

- New `/photo` screen: a live rear-camera viewfinder (`getUserMedia`, `facingMode: environment`) that opens as soon as the screen loads, with a shutter button. The frame goes through the normal image pipeline (origin `photo`), and the app moves to the result screen.
- If camera access fails or is denied, `/photo` falls back to a button that opens the system camera with a file input.
- Manifest shortcuts, in priority order, each with its own icon: Take a photo, Voice entry, New expense, New income, Screenshot. Android shows about four.
- `Permissions-Policy` allows `camera=(self)`. It was `camera=()`, which would block the viewfinder.

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: in-app camera.
- `installable-app`: shortcut set and icons.

## Impact

The new `src/features/screenshot/PhotoPage.tsx`, router, layout, `vite.config.ts`, `public/icons/shortcut-*.png`, `vercel.json`.
