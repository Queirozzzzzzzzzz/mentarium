import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import { defineConfig } from 'vitest/config'
import { contentPacks } from './tools/content/plugin.ts'

/** Every supported browser reads WOFF2, so KaTeX's older font files stay out of the build. */
const onlyModernFonts: Plugin = {
  name: 'only-modern-fonts',
  enforce: 'pre',
  transform: (code, id) => (id.split('?')[0]!.endsWith('katex.min.css') ? { code: code.replace(/,url\([^)]+\.(?:woff|ttf)\) format\("(?:woff|truetype)"\)/g, ''), map: null } : undefined),
}

/** `--mode android` builds the same app for the Android package: served from its root, without a service worker. */
export default defineConfig(({ mode }) => ({
  base: mode === 'android' ? '/' : '/mentarium/',
  build: {
    assetsInlineLimit: 0,
    outDir: mode === 'android' ? 'dist-android' : 'dist',
    // The oldest browsers supported. Keep in step with minWebViewVersion in capacitor.config.ts.
    target: ['chrome111', 'edge111', 'firefox114', 'safari16.4'],
  },
  plugins: [
    react(),
    onlyModernFonts,
    contentPacks(),
    mode !== 'android' && VitePWA({
      // A new version waits until every window is closed, so an update never interrupts a session.
      registerType: 'prompt',
      injectRegister: 'script-defer',
      manifest: {
        id: '/mentarium/',
        name: 'Mentarium',
        short_name: 'Mentarium',
        description: 'Adaptive tutor for ENEM, Fuvest and ITA. Tutor adaptativo para ENEM, Fuvest e ITA.',
        display: 'standalone',
        background_color: '#f4f6f5',
        theme_color: '#f4f6f5',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{html,js,css,webp,png,woff2}', 'content/*.json'], globIgnores: ['unsupported.html'] },
    }),
  ],
  test: { include: ['tests/unit/**/*.test.ts'] },
}))
