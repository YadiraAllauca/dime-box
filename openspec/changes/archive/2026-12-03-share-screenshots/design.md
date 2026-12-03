## Decisions

- **`importScripts` rather than `injectManifest`:** keeps the generated worker and adds only a fetch listener for `POST /capture/share`. The listener is registered before Workbox's routes, and Workbox only routes GET, so they don't collide.
- **Stash in Cache Storage** (`dime-box-share`, keys `/__shared/<n>`): available to both the worker and the page, with no IndexedDB schema involvement. The page deletes the entries after reading them. The redirect is `303` so reloading doesn't re-post.
- **Limits:** at most 10 images per share, and only `image/*` files. The text fields are capped by the existing intake schema.
- When images are shared, the accompanying text (often a file name or caption) is ignored.
