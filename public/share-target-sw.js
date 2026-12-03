/* global self, caches, Response, URL, URLSearchParams */
// Imported by the generated service worker (vite.config.ts → workbox.importScripts).
// Receives Android "Share → Dime Box" posts, stashes shared images in Cache Storage,
// and redirects to the share page, which reads and deletes them.
const SHARE_CACHE = 'dime-box-share'
const MAX_IMAGES = 10

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url)
  if (event.request.method !== 'POST' || url.pathname !== '/capture/share') return

  event.respondWith(
    (async () => {
      const form = await event.request.formData()
      const params = new URLSearchParams()
      for (const key of ['title', 'text', 'url']) {
        const value = form.get(key)
        if (typeof value === 'string' && value) params.set(key, value.slice(0, 4000))
      }

      const files = form
        .getAll('image')
        .filter((f) => typeof f !== 'string' && f.type.startsWith('image/'))
        .slice(0, MAX_IMAGES)
      if (files.length) {
        const cache = await caches.open(SHARE_CACHE)
        await Promise.all(
          files.map((file, i) =>
            cache.put(`/__shared/${i}`, new Response(file, { headers: { 'Content-Type': file.type } })),
          ),
        )
        params.set('images', String(files.length))
      }
      return Response.redirect(`/capture/share?${params}`, 303)
    })(),
  )
})
