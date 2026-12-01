import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // The learner app must work offline (CLAUDE.md rule 5), so the app shell
      // and the fonts are precached. Audio is cached on demand once the audio
      // feature exists.
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Lisanul Quran',
        short_name: 'Lisanul Quran',
        description: 'Learn the words of the Quran, in Bangla and English.',
        lang: 'bn',
        theme_color: '#0f766e',
        background_color: '#fffdf7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            // Word audio from Supabase Storage: play it again offline.
            urlPattern: /\/storage\/v1\/object\/public\/audio\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'lisanul-audio',
              expiration: { maxEntries: 500, maxAgeSeconds: 60 * 60 * 24 * 90 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      devOptions: {
        // Lets the service worker be checked in `pnpm dev` too.
        enabled: false,
        type: 'module',
      },
    }),
  ],
  server: {
    port: 5173,
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    // The full-lesson test walks a real lesson with its real feedback pauses.
    testTimeout: 60_000,
  },
});
