/**
 * Captures the screens for visual review. Needs a running preview server.
 * Usage: node tools/screenshots.ts [output folder]
 */
import { mkdirSync } from 'node:fs'
import { chromium } from '@playwright/test'

const out = process.argv[2] ?? 'screenshots'
const base = process.env['BASE_URL'] ?? 'http://localhost:4173/mentarium/'
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }
const text = {
  'pt-BR': { start: 'Começar estudo', label: 'Sua resposta, em reais', check: 'Conferir', settings: 'Configurações' },
  'en-US': { start: 'Start studying', label: 'Your answer, in reais', check: 'Check', settings: 'Settings' },
}
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()
await Promise.all((['pt-BR', 'en-US'] as const).flatMap((locale) => Object.entries(sizes).flatMap(([device, viewport]) => (['light', 'dark'] as const).flatMap((colorScheme) => (['modern', 'aero'] as const).map(async (style) => {
  const page = await browser.newPage({ viewport, locale, colorScheme, deviceScaleFactor: device === 'mobile' ? 2 : 1, reducedMotion: 'reduce' })
  const shot = (name: string) => page.screenshot({ path: `${out}/${style}-${device}-${name}-${colorScheme === 'light' ? 'day' : 'night'}-${locale}.jpg`, quality: 88 })
  const w = text[locale]
  await page.addInitScript((value) => localStorage.setItem('mentarium-preferences', JSON.stringify({ style: value })), style)
  await page.goto(base, { waitUntil: 'networkidle' })
  await shot('home')
  await page.getByRole('button', { name: w.settings }).click()
  await shot('settings')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: w.start }).click()
  await page.getByLabel(w.label).fill('162')
  await shot('study')
  await page.getByRole('button', { name: w.check }).click()
  await shot('feedback')
  await page.close()
})))))
await browser.close()
