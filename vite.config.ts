import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  base: '/mentarium/',
  build: { assetsInlineLimit: 0 },
  plugins: [
    react(),
    VitePWA({
      // A new version waits until every window is closed, so an update never interrupts a session.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      manifest: {
        id: '/mentarium/',
        name: 'Mentarium',
        short_name: 'Mentarium',
        description: 'Adaptive tutor for ENEM, Fuvest and ITA. Tutor adaptativo para ENEM, Fuvest e ITA.',
        display: 'standalone',
        background_color: '#6cc3ea',
        theme_color: '#3a9fe0',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{html,js,css,webp,png,woff2}'] },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.ts'] },
})
