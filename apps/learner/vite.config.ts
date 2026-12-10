import { createReadStream } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

/**
 * The drawing Hudhud was cut out of, served while developing and never
 * built. /?hudhud stands the puppet next to it to check that the two are
 * the same picture, which needs hero on the page - but hero is a 900 KB
 * jpeg of a bird nobody learning Arabic ever has to download. `apply:
 * 'serve'` is what keeps it out: in a build this plugin does not run, so
 * the file is neither copied nor referenced.
 */
function heroWhileDeveloping(): Plugin {
  const hero = fileURLToPath(new URL('../../assets/hudhud/raw/hero.jpeg', import.meta.url));
  return {
    name: 'hudhud-hero',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/_hero.jpeg', (_request, reply) => {
        reply.setHeader('Content-Type', 'image/jpeg');
        createReadStream(hero)
          .on('error', () => {
            reply.statusCode = 404;
            reply.end();
          })
          .pipe(reply);
      });
    },
  };
}

export default defineConfig({
  plugins: [
    heroWhileDeveloping(),
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      // The learner app must work offline (CLAUDE.md rule 5), so the app shell
      // and the fonts are precached. Audio is cached on demand once the audio
      // feature exists.
      includeAssets: ['favicon-16x16.png', 'favicon-32x32.png', 'apple-touch-icon.png'],
      manifest: {
        name: 'Lisanul Quran',
        short_name: 'Lisanul Quran',
        description: 'Learn the words of the Quran, in Bangla and English.',
        lang: 'bn',
        theme_color: '#0f3d2e',
        background_color: '#fffdf7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            // Android crops this one to whatever shape the launcher likes, so
            // Hudhud sits well inside the safe middle and the emerald takes
            // the trimming.
            src: 'pwa-512x512-maskable.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // Hudhud needs nothing here any more. He is thirteen flat shapes in
        // the bundle itself now rather than a folder of drawings, so he is
        // offline the moment the app is.
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        runtimeCaching: [
          {
            // The paintings behind the path, kept once a place has been
            // reached. Not precached: all fourteen come to nine megabytes,
            // and most of the path is still locked on the day a learner
            // installs the app. What they are in and what is next is warmed
            // by the path itself (ui/regionArt.ts), so those two are here
            // before the signal goes — and a place walked to later is kept
            // from the moment it is first seen.
            urlPattern: /\/regions\/[a-z0-9-]+-\d+\.webp$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'lisanul-regions',
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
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
