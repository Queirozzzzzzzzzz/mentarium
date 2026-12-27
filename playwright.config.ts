import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  workers: 4,
  forbidOnly: Boolean(process.env['CI']),
  reporter: 'list',
  use: { baseURL: 'http://localhost:4173/mentarium/', locale: 'pt-BR' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, locale: 'pt-BR' } },
    { name: 'mobile', use: { ...devices['Pixel 7'], locale: 'pt-BR' } },
  ],
  webServer: { command: 'npm run preview', url: 'http://localhost:4173/mentarium/', reuseExistingServer: !process.env['CI'] },
})
