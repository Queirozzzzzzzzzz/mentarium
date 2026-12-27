import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'

const words = {
  'pt-BR': { start: 'Começar estudo', resume: 'Continuar estudo', pause: 'Pausar', answer: 'Sua resposta, em reais', right: '162,00', check: 'Conferir', ok: 'Isso mesmo', next: 'Continuar', option: 'É 4% menor', finish: 'Concluir', settings: 'Configurações', close: 'Fechar' },
  'en-US': { start: 'Start studying', resume: 'Continue studying', pause: 'Pause', answer: 'Your answer, in reais', right: '162.00', check: 'Check', ok: 'That’s right', next: 'Continue', option: 'It is 4% lower', finish: 'Finish', settings: 'Settings', close: 'Close' },
} as const
const styles = ['modern', 'aero'] as const
const prefer = (page: Page, preferences: object) => page.addInitScript((value) => localStorage.setItem('mentarium-preferences', value), JSON.stringify(preferences))
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function completeSession(page: Page, w: (typeof words)[keyof typeof words]) {
  await button(page, w.start).click()
  await page.getByLabel(w.answer).fill(w.right)
  await button(page, w.check).click()
  await expect(page.getByRole('heading', { name: w.ok })).toBeVisible()
  await button(page, w.next).click()
  await page.getByText(w.option).click()
  await button(page, w.check).click()
  await expect(page.getByRole('heading', { name: w.ok })).toBeVisible()
  await button(page, w.finish).click()
  await expect(button(page, w.start)).toBeVisible()
}

for (const locale of ['pt-BR', 'en-US'] as const) {
  test.describe(locale, () => {
    test.use({ locale })
    const w = words[locale]

    test('a session can be completed', async ({ page }) => {
      await page.goto('./')
      await expect(page.locator('html')).toHaveAttribute('lang', locale)
      await completeSession(page, w)
    })

    for (const style of styles) {
      for (const theme of ['light', 'dark'] as const) {
        test(`no accessibility violations, ${style} ${theme}`, async ({ page }) => {
          await prefer(page, { style })
          await page.emulateMedia({ colorScheme: theme, reducedMotion: 'reduce' })
          const scan = async () => expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
          await page.goto('./')
          await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
          await expect(page.locator('html')).toHaveAttribute('data-style', style)
          await scan()
          await button(page, w.settings).click()
          await scan()
          await button(page, w.close).click()
          await button(page, w.start).click()
          await page.getByLabel(w.answer).fill('160')
          await scan()
          await button(page, w.check).click()
          await scan()
          await button(page, w.next).click()
          await scan()
        })
      }

      test(`nothing overflows and controls are large enough, ${style}`, async ({ page }) => {
        await prefer(page, { style })
        await page.emulateMedia({ reducedMotion: 'reduce' })
        const fits = async () => {
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
          const small = await page.locator('button:visible, select:visible, input.field:visible, .pick:visible').evaluateAll((list) => list.filter((element) => element.getBoundingClientRect().height < 47.9 || element.getBoundingClientRect().width < 47.9).map((element) => element.textContent))
          expect(small).toEqual([])
          const clipped = await page.locator('button:visible, .pick:visible').evaluateAll((list) => list.filter((element) => element.scrollWidth > element.clientWidth + 1).map((element) => element.textContent))
          expect(clipped).toEqual([])
        }
        for (const [width, height] of [[320, 640], [360, 740], [768, 1024], [740, 360], [1440, 900]] as const) {
          await page.setViewportSize({ width, height })
          await page.goto('./')
          await expect(button(page, w.start)).toBeVisible()
          await fits()
          await button(page, w.settings).click()
          await fits()
          await button(page, w.close).click()
          await button(page, w.start).click()
          await page.getByLabel(w.answer).fill('160')
          await button(page, w.check).click()
          await fits()
        }
      })
    }
  })
}

test.describe('unsupported browser language', () => {
  test.use({ locale: 'es-ES' })
  test('falls back to English', async ({ page }) => {
    await page.goto('./')
    await expect(button(page, words['en-US'].start)).toBeVisible()
  })
})

test('switching language mid-session keeps the typed answer, and is remembered', async ({ page }) => {
  const pt = words['pt-BR'], en = words['en-US']
  await page.goto('./')
  await button(page, pt.start).click()
  await page.getByLabel(pt.answer).fill('1,500')
  await expect(page.getByText('Lido como R$ 1,50')).toBeVisible()
  await button(page, pt.pause).click()
  await button(page, pt.settings).click()
  await page.getByLabel('Idioma').selectOption('en-US')
  await button(page, en.close).click()
  await button(page, en.resume).click()
  await expect(page.getByLabel(en.answer)).toHaveValue('1,500')
  await expect(page.getByText('Read as R$1,500.00')).toBeVisible()
  await page.reload()
  await expect(button(page, en.start)).toBeVisible()
})

test('works entirely by keyboard', async ({ page }) => {
  const w = words['pt-BR']
  await page.goto('./')
  const reach = async (name: string) => {
    for (let i = 0; i < 12; i++) {
      if (await button(page, name).evaluate((element) => element === document.activeElement)) return
      await page.keyboard.press('Tab')
    }
    throw new Error(`Could not reach ${name}`)
  }
  await reach(w.settings)
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
  await expect(button(page, w.settings)).toBeFocused()
  await page.reload()
  await reach(w.start)
  await page.keyboard.press('Enter')
  await page.keyboard.press('Tab')
  await page.keyboard.type('162')
  await page.keyboard.press('Enter')
  await expect(page.getByRole('heading', { name: w.ok })).toBeVisible()
  await expect(button(page, w.next)).toBeFocused()
})

test('motion follows the system and the setting', async ({ page }) => {
  const w = words['pt-BR']
  const running = () => page.evaluate(() => document.getAnimations().length)
  await page.goto('./')
  await expect(button(page, w.start)).toBeVisible()
  expect(await running()).toBe(0)
  await button(page, w.settings).click()
  await page.getByLabel('Frutiger Aero').check()
  await button(page, w.close).click()
  await expect.poll(running).toBeGreaterThan(0)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect.poll(running).toBe(0)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await expect.poll(running).toBeGreaterThan(0)
  await button(page, w.settings).click()
  await page.getByLabel('Movimento suave').uncheck()
  await expect.poll(running).toBe(0)
})

test('opens and works offline after one visit, in both languages, styles and themes', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  for (const [locale, scheme, style] of [['pt-BR', 'light', 'aero'], ['en-US', 'dark', 'aero'], ['pt-BR', 'dark', 'modern'], ['en-US', 'light', 'modern']] as const) {
    await page.evaluate((value) => localStorage.setItem('mentarium-preferences', JSON.stringify(value)), { locale, style })
    await page.emulateMedia({ colorScheme: scheme })
    await page.reload()
    await completeSession(page, words[locale])
    const images = await page.locator('.scene__stage img').evaluateAll((list) => list.map((image) => (image as HTMLImageElement).naturalWidth))
    expect(images.length).toBe(style === 'aero' ? 2 : 0)
    for (const width of images) expect(width).toBeGreaterThan(0)
    expect(await page.evaluate(() => document.fonts.check("16px 'Open Sans Variable'"))).toBe(true)
  }
})

test('keeps the study content of every area available offline', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  // The service worker answers for a page from its second visit on.
  await page.reload()
  const areas = ['matematica', 'fisica', 'quimica', 'biologia', 'historia', 'geografia', 'filosofia', 'sociologia', 'portugues', 'literatura', 'ingles', 'espanhol', 'redacao']
  const loaded = await page.evaluate(async (names) => Promise.all(names.map(async (name) => {
    const pack = await (await fetch(`content/${name}.json`)).json()
    return [pack.area, pack.format, pack.concepts.length > 0, pack.concepts.every((concept: { text: object }) => 'pt-BR' in concept.text && 'en-US' in concept.text)]
  })), areas)
  expect(loaded).toEqual(areas.map((area) => [area, '1.0', true, true]))
})

test('is installable and contacts no other server', async ({ page, baseURL }) => {
  const outside: string[] = []
  page.on('request', (request) => { if (!request.url().startsWith(new URL(baseURL!).origin) && !request.url().startsWith('data:')) outside.push(request.url()) })
  await page.goto('./')
  const href = await page.locator('link[rel=manifest]').getAttribute('href')
  const manifest = await (await page.request.get(new URL(href!, baseURL).href)).json()
  expect(manifest).toMatchObject({ display: 'standalone', start_url: '/mentarium/', scope: '/mentarium/' })
  for (const icon of manifest.icons) expect((await page.request.get(new URL(icon.src, baseURL).href)).headers()['content-type']).toBe('image/png')
  await page.waitForLoadState('networkidle')
  expect(outside).toEqual([])
})

test('the visual style is chosen in settings, remembered, and independent of light and dark', async ({ page }) => {
  const w = words['pt-BR'], html = page.locator('html')
  const pictures: string[] = []
  page.on('request', (request) => { if (request.url().endsWith('.webp') && !request.serviceWorker()) pictures.push(request.url()) })
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('./')
  await expect(html).toHaveAttribute('data-style', 'modern')
  await expect(page.locator('.scene')).toHaveCount(0)
  expect(pictures).toEqual([])
  await button(page, w.settings).click()
  await page.getByLabel('Escuro').check()
  await expect(html).toHaveAttribute('data-style', 'modern')
  await page.getByLabel('Frutiger Aero').check()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.scene')).toHaveCount(1)
  await page.reload()
  await expect(html).toHaveAttribute('data-style', 'aero')
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await button(page, w.settings).click()
  await page.getByLabel('Moderno').check()
  await expect(html).toHaveAttribute('data-theme', 'dark')
  await expect(page.locator('.scene')).toHaveCount(0)
})

test('back closes what is open, keeps the session, and never leaves a dead step', async ({ page }) => {
  const w = words['pt-BR']
  await page.goto('about:blank')
  await page.goto('./')
  await button(page, w.settings).click()
  await page.goBack()
  await expect(page.getByRole('dialog')).toBeHidden()
  await button(page, w.start).click()
  await page.getByLabel(w.answer).fill('16')
  await page.goBack()
  await button(page, w.resume).click()
  await expect(page.getByLabel(w.answer)).toHaveValue('16')
  await page.reload()
  await expect(button(page, w.start)).toBeVisible()
  await page.goBack()
  expect(page.url()).toBe('about:blank')
})

test('the answer field stays visible when a keyboard leaves little room', async ({ page }) => {
  const w = words['pt-BR']
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto('./')
  await button(page, w.start).click()
  await page.getByLabel(w.answer).click()
  await page.setViewportSize({ width: 780, height: 150 })
  await expect(page.getByLabel(w.answer)).toBeInViewport({ ratio: 1 })
})
