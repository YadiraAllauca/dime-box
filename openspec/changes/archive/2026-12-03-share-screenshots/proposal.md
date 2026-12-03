## Why

Screenshots usually live in the gallery. Opening Dime Box and picking the file is slower than Share → Dime Box from the gallery or the screenshot preview.

## What Changes

- The manifest share target becomes `POST multipart/form-data` and accepts `image/*` files (one or several) besides title, text and url.
- A small service-worker script (imported into the generated worker) handles that POST:
  - it stores the images in Cache Storage under a private cache;
  - it redirects to `/capture/share` with the text fields and the image count.
- The share page reads and deletes the stashed images, downscales each one, and sends it through `ingestImage()`. Without images, shared text works as before.

Native code: none. Applies to the installed PWA (Chrome on Android).

## Capabilities

### New Capabilities

### Modified Capabilities
- `capture-inbox`: the share sheet accepts images.

## Impact

`vite.config.ts` (manifest, `workbox.importScripts`), `public/share-target-sw.js`, `ShareTargetPage`.
