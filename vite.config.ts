/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// GitHub Pages serves the app from /<repo-name>/. The deploy workflow sets
// BASE_PATH; locally the app runs from the root.
const base = process.env.BASE_PATH ?? '/';

// Shown in the app so it is clear which build is installed on the phone.
const sha = process.env.GITHUB_SHA?.slice(0, 7) ?? 'local';
const appVersion = `${process.env.npm_package_version ?? '0.0.0'} (${sha})`;

export default defineConfig({
  base,
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    // Lessons are split by level, apart from the engine, so a corrected lesson makes the
    // phone download one level again and not the whole app.
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              debugName: 'lessons',
              test: /[\\/]content[\\/]units[\\/]/,
              name: (id: string) => `lessons-${/([ab][12])-\d+\.json/.exec(id)?.[1] ?? 'other'}`,
            },
            { name: 'passages', test: /[\\/]content[\\/]passage(s|-times)\.json/ },
            { name: 'practice', test: /[\\/]content[\\/]practice\.json/ },
          ],
        },
      },
    },
    chunkSizeWarningLimit: 3000,
  },
  plugins: [
    react(),
    VitePWA({
      // 'prompt': a new version waits until the learner taps "Reload",
      // so an update never interrupts a lesson.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Srpski: learn Serbian',
        short_name: 'Srpski',
        description: 'Learn conversational Serbian, from beginner to B2.',
        lang: 'en',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f3f5fb',
        theme_color: '#f3f5fb',
        start_url: base,
        scope: base,
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // Cache everything the app needs to run offline, including content JSON and the
        // audio index. The clips themselves (thousands of MP3s) are not precached: each
        // is cached when a session that uses it opens, or after it is first played.
        // A level's lessons are over Workbox's 2 MB default; without this the build fails.
        maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,json,webmanifest}'],
        runtimeCaching: [
          {
            urlPattern: /\/audio\/.+\.mp3$/,
            handler: 'CacheFirst',
            options: {
              cacheName: 'audio-clips',
              // Safari asks for audio in byte ranges; serve those from the cached file.
              rangeRequests: true,
              cacheableResponse: { statuses: [200] },
              expiration: { maxEntries: 40000 },
            },
          },
        ],
      },
    }),
  ],
  // Tens of thousands of clips: watching them stalls the dev server, most of all while recording.
  server: { watch: { ignored: ['**/public/audio/**'] } },
  test: {
    include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
    environment: 'node',
    // Some tests go through every exercise of the course, which takes a while on a busy machine.
    testTimeout: 30_000,
  },
});
