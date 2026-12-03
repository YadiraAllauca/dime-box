import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/*.png'],
      manifest: {
        name: 'Dime Box',
        short_name: 'Dime Box',
        description: 'Private, on-device money tracker with AI categorization.',
        theme_color: '#f3f1f8',
        background_color: '#f3f1f8',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Lets Android share text (bank SMS, e-mails) and screenshots into the capture inbox.
        // The POST is handled by public/share-target-sw.js.
        share_target: {
          action: '/capture/share',
          method: 'POST',
          enctype: 'multipart/form-data',
          params: {
            title: 'title',
            text: 'text',
            url: 'url',
            files: [{ name: 'image', accept: ['image/*', '.png', '.jpg', '.jpeg', '.webp'] }],
          },
        },
        // Android shows about four, in this order.
        shortcuts: [
          { name: 'Take a photo', short_name: 'Photo', url: '/photo', icons: [{ src: '/icons/shortcut-photo.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Voice entry', short_name: 'Voice', url: '/voice', icons: [{ src: '/icons/shortcut-voice.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'New expense', short_name: 'Expense', url: '/new?type=expense', icons: [{ src: '/icons/shortcut-expense.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'New income', short_name: 'Income', url: '/new?type=income', icons: [{ src: '/icons/shortcut-income.png', sizes: '192x192', type: 'image/png' }] },
          { name: 'Screenshot', short_name: 'Screenshot', url: '/screenshot', icons: [{ src: '/icons/shortcut-screenshot.png', sizes: '192x192', type: 'image/png' }] },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        importScripts: ['/share-target-sw.js'],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
  },
})
