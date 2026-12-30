import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { button, doOne, enter, openWith, prefer, sessionAt, shown, words } from './helpers.ts'

const styles = ['modern', 'aero'] as const
const pt = words['pt-BR'], en = words['en-US']
const numeric = { concept: 'mat.contagem', item: 'malha' }
const lesson = { kind: 'explanation' as const, concept: 'mat.contagem', part: 'preciso', why: 'explain' }
const scan = async (page: Page) => { expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]) }

for (const locale of ['pt-BR', 'en-US'] as const) {
  test.describe(locale, () => {
    test.use({ locale })
    const w = words[locale]

    test('open, click and study: no other decision is needed', async ({ page }) => {
      await page.goto('./')
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await button(page, w.start).click()
      for (const right of [true, false, true]) await doOne(page, locale, right)
      await button(page, w.pause).click()
      await expect(button(page, w.resume)).toBeVisible()
    })

    for (const style of styles) {
      for (const theme of ['light', 'dark'] as const) {
        test(`no accessibility violations, ${style} ${theme}`, async ({ page }) => {
          await prefer(page, { style })
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
          await openWith(page, sessionAt(numeric))
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
          await expect(page.locator('html')).toHaveAttribute('data-style', style)
          await scan(page)
          await button(page, w.settings).click()
          await scan(page)
          await button(page, w.deleteStudent).click()
          await scan(page)
          await button(page, w.cancel).click()
          await button(page, w.close).click()
          await button(page, w.resume).click()
          await enter(page, locale, false)
          await scan(page)
          await button(page, w.hint).click()
          await button(page, w.check).click()
          await expect(page.locator('.feedback')).toBeVisible()
          await scan(page)
          await button(page, w.continue).click()
          await expect(page.locator('.feedback')).toBeHidden()
          await shown(page)
          await scan(page)
        })
      }

      test(`nothing overflows and controls are large enough, ${style}`, async ({ page }) => {
        await prefer(page, { style })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        await openWith(page, sessionAt(numeric))
        const fits = async () => {
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
          const small = await page.locator('button:visible, select:visible, input.field:visible, .pick:visible').evaluateAll((list) => list.filter((element) => element.getBoundingClientRect().height < 47.9 || element.getBoundingClientRect().width < 47.9).map((element) => element.textContent))
          expect(small).toEqual([])
          const clipped = await page.locator('button:visible, .pick:visible').evaluateAll((list) => list.filter((element) => element.scrollWidth > element.clientWidth + 1).map((element) => element.textContent))
          expect(clipped).toEqual([])
        }
        for (const [width, height] of [[320, 640], [360, 740], [768, 1024], [740, 360], [1440, 900]] as const) {
          await page.setViewportSize({ width, height })
          await page.reload()
          await expect(button(page, w.resume)).toBeVisible()
          await fits()
          await button(page, w.settings).click()
          await fits()
          await button(page, w.close).click()
          await button(page, w.resume).click()
          await enter(page, locale)
          await fits()
        }
        await button(page, w.check).click()
        await expect(page.locator('.feedback--right')).toBeVisible()
        for (const width of [320, 1440]) { await page.setViewportSize({ width, height: 800 }); await fits() }
      })
    }
  })
}

test.describe('unsupported browser language', () => {
  test.use({ locale: 'es-ES' })
  test('falls back to English', async ({ page }) => {
    await page.goto('./')
    await expect(button(page, en.start)).toBeVisible()
  })
})

test('works entirely by keyboard', async ({ page }) => {
  await openWith(page, sessionAt(numeric))
  const reach = async (name: string) => {
    for (let i = 0; i < 20; i++) {
      if (await button(page, name).evaluate((element) => element === document.activeElement)) return
      await page.keyboard.press('Tab')
    }
    throw new Error(`Could not reach ${name}`)
  }
  await reach(pt.settings)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(button(page, pt.settings)).toBeFocused()
  await page.reload()
  await reach(pt.resume)
  await page.keyboard.press('Enter')
  await expect(page.locator('.study__title')).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(page.getByLabel(pt.answerLabel)).toBeFocused()
  await page.keyboard.type('5')
  await page.keyboard.press('Enter')
  await expect(page.locator('.feedback')).toBeVisible()
  await expect(button(page, pt.continue)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(page.locator('.study__title')).toBeFocused()
})

test('motion follows the system and the setting', async ({ page }) => {
  const running = () => page.evaluate(() => document.getAnimations().length)
  await page.goto('./')
  await expect(button(page, pt.start)).toBeVisible()
  expect(await running()).toBe(0)
  await button(page, pt.settings).click()
  await page.getByLabel(pt.styleAero).check()
  await button(page, pt.close).click()
  await expect.poll(running).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(running).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(running).toBeGreaterThan(0)
  await button(page, pt.settings).click()
  await page.getByLabel(pt.animations).uncheck()
  await expect.poll(running).toBe(0)
})

test('is installable and contacts no other server', async ({ page, baseURL }) => {
  const outside: string[] = []
  page.on('request', (request) => { if (!/^(data|blob):/.test(request.url()) && !request.url().startsWith(new URL(baseURL!).origin)) outside.push(request.url()) })
  await page.goto('./')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await page.request.get(new URL(href!, baseURL).href)).json() as { icons: { src: string }[] }
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/mentarium/', scope: '/mentarium/' })
  for (const icon of manifest.icons) expect((await page.request.get(new URL(icon.src, baseURL).href)).headers()['content-type']).toBe('image/png')
  await button(page, pt.start).click()
  await doOne(page, 'pt-BR')
  await page.waitForLoadState('networkidle')
  expect(outside).toEqual([])
})

test('the visual style is chosen in settings, remembered, and independent of light and dark', async ({ page }) => {
  const html = page.locator('html')
  const pictures: string[] = []
  page.on('request', (request) => { if (request.url().endsWith('.webp') && !request.serviceWorker()) pictures.push(request.url()) })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  await expect(html).toHaveAttribute('data-style', 'modern')
  await expect(page.locator('.scene')).toHaveCount(0)
  expect(pictures).toEqual([])
  await button(page, pt.settings).click()
  await page.getByLabel(pt.themeDark).check()
  await expect(html).toHaveAttribute('data-style', 'modern')
  await page.getByLabel(pt.styleAero).check()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.scene')).toHaveCount(1)
  await page.reload()
  await expect(html).toHaveAttribute('data-style', 'aero')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await button(page, pt.settings).click()
  await page.getByLabel(pt.styleModern).check()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.scene')).toHaveCount(0)
})

test('back closes what is open, keeps the session, and never leaves a dead step', async ({ page }) => {
  await openWith(page, sessionAt(numeric))
  await page.goto('about:blank')
  await page.goto('./')
  await button(page, pt.settings).click()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await button(page, pt.resume).click()
  await page.getByLabel(pt.answerLabel).fill('16')
  await page.goBack()
  await button(page, pt.resume).click()
  await expect(page.getByLabel(pt.answerLabel)).toHaveValue('16')
  await page.waitForTimeout(600)
  await page.reload()
  await button(page, pt.resume).click()
  await expect(page.getByLabel(pt.answerLabel)).toHaveValue('16')
  await page.reload()
  await expect(button(page, pt.resume)).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('the answer field stays visible when a keyboard leaves little room', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  await openWith(page, sessionAt(numeric))
  await button(page, pt.resume).click()
  await page.getByLabel(pt.answerLabel).click()
  await page.setViewportSize({ width: 780, height: 150 })
  await expect(page.getByLabel(pt.answerLabel)).toBeInViewport({ ratio: 1 })
})

test('formulas are drawn, and read aloud as maths', async ({ page }) => {
  await openWith(page, sessionAt(lesson))
  await button(page, pt.resume).click()
  expect((await shown(page)).kind).toBe('explanation')
  await expect(page.locator('.katex math').first()).toBeAttached()
  await expect(page.locator('.katex-error')).toHaveCount(0)
  // The font arrives a moment after the formula.
  await expect.poll(() => page.evaluate(() => document.fonts.check('16px KaTeX_Main'))).toBe(true)
  await scan(page)
})
