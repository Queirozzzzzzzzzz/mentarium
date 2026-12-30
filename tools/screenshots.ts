/**
 * Captures the screens for visual review. Needs a running preview server.
 * Usage: node tools/screenshots.ts [output folder] [part of a file name to capture only those]
 */
import { mkdirSync } from 'node:fs'
import { chromium, type Page } from '@playwright/test'
import { button, contentIndex, enter, openWith, prefer, sessionAt, words } from '../tests/e2e/helpers.ts'
import { longHistory } from '../tests/shared/history.ts'

const [out = 'screenshots', only = ''] = process.argv.slice(2)
const base = process.env['BASE_URL'] ?? 'http://localhost:4173/mentarium/'
const sizes = { desktop: { width: 1440, height: 900 }, mobile: { width: 390, height: 844 } }
mkdirSync(out, { recursive: true })
const browser = await chromium.launch()

const jobs = (['pt-BR', 'en-US'] as const).flatMap((locale) => Object.entries(sizes).flatMap(([device, viewport]) => (['light', 'dark'] as const).flatMap((colorScheme) => (['modern', 'aero'] as const).map((style) => async () => {
  const nameOf = (screen: string) => `${style}-${device}-${screen}-${colorScheme === 'light' ? 'day' : 'night'}-${locale}`
  const w = words[locale]
  /** Each group of screens starts from its own place in a session. */
  const visit = async (names: string[], start: Parameters<typeof sessionAt>[0] | undefined, take: (page: Page, shot: (name: string, whole?: boolean) => Promise<void>) => Promise<void>) => {
    if (!names.some((name) => nameOf(name).includes(only))) return
    const page = await browser.newPage({ baseURL: base, viewport, locale, colorScheme, deviceScaleFactor: device === 'mobile' ? 2 : 1, reducedMotion: 'reduce', serviceWorkers: 'block' })
    await prefer(page, { style })
    if (start) await openWith(page, sessionAt(start)); else await page.goto('./', { waitUntil: 'networkidle' })
    await take(page, async (name, whole = false) => { await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(150); await page.screenshot({ fullPage: whole, path: `${out}/${nameOf(name)}.jpg`, quality: 88 }) })
    await page.close()
  }
  await visit(['home', 'settings'], undefined, async (page, shot) => {
    await shot('home')
    await button(page, w.settings).click()
    await shot('settings')
  })
  await visit(['study', 'feedback'], { concept: 'mat.porcentagem.variacao', item: 'preco-original' }, async (page, shot) => {
    await button(page, w.resume).click()
    await enter(page, locale)
    await shot('study')
    await button(page, w.check).click()
    await shot('feedback')
  })
  await visit(['choice'], { concept: 'his.brasil.vargas', item: 'clt-excluidos', kind: 'probe', why: 'first-check' }, async (page, shot) => { await button(page, w.resume).click(); await enter(page, locale); await shot('choice') })
  await visit(['lesson'], { concept: 'mat.contagem', kind: 'explanation', part: 'preciso', why: 'explain' }, async (page, shot) => { await button(page, w.resume).click(); await page.locator('.katex').first().waitFor(); await shot('lesson') })
  await visit(['topics', 'lesson-mathematics', 'lesson-physics', 'lesson-history'], undefined, async (page, shot) => {
    await button(page, w.topics).click()
    await shot('topics')
    for (const [name, concept] of [['mathematics', 'mat.funcao.quadratica'], ['physics', 'fis.energia.mecanica'], ['history', 'his.brasil.abolicao']] as const) {
      await page.locator(`[data-concept="${concept}"]`).click()
      await page.locator('.figure svg').first().waitFor()
      while (await button(page, w.allSteps).count()) await button(page, w.allSteps).first().click()
      await shot(`lesson-${name}`, true)
      await page.goBack()
    }
  })
  await visit(['wrong-option'], { concept: 'his.brasil.abolicao', item: 'ingles-ver' }, async (page, shot) => {
    await button(page, w.resume).click()
    await page.locator('.pick:has(input[value="fim"])').click()
    await button(page, w.check).click()
    await page.locator('.feedback summary').click()
    await shot('wrong-option', true)
  })
  await visit(['history', 'progress', 'map', 'world', 'region'], undefined, async (page, shot) => {
    const now = Date.now(), { events, topics } = longHistory(await contentIndex(page), now - 3_600_000, -new Date(now).getTimezoneOffset())
    await openWith(page, events)
    await button(page, w.history).click()
    await shot('history')
    await page.goBack()
    await button(page, w.progress).click()
    await shot('progress')
    await page.locator(`[data-concept="${topics.mastered}"]`).click()
    await page.locator(`[data-concept="${topics.mastered}"]`).scrollIntoViewIfNeeded()
    await shot('map')
    await page.goBack()
    await button(page, w.world).click()
    await page.locator('canvas[data-drawn=true]').waitFor()
    await shot('world')
    await page.locator('[data-region=matematica]').click()
    await shot('region')
  })
}))))
// A few at a time: each one draws large pictures.
const queue = [...jobs]
await Promise.all(Array.from({ length: 4 }, async () => { for (let job = queue.shift(); job; job = queue.shift()) await job() }))
await browser.close()
