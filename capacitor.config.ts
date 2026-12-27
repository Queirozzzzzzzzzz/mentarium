import type { CapacitorConfig } from '@capacitor/cli'

// The app's web address stays at Capacitor's default, https://localhost, permanently:
// browser storage belongs to an address, so changing it would strand every student's data.
const config: CapacitorConfig = {
  appId: 'io.github.queirozzzzzzzzzz.mentarium',
  appName: 'Mentarium',
  webDir: 'dist-android',
  android: { minWebViewVersion: 111 },
  server: { errorPath: 'unsupported.html' },
  plugins: { SystemBars: { initialViewportFitValueHint: 'cover' } },
}

export default config
