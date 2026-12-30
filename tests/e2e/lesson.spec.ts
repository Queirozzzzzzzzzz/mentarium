import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { button, openWith, prefer, sessionAt, shown, storedEvents, words } from './helpers.ts'

const pt = words['pt-BR']
const samples = ['mat.funcao.quadratica', 'fis.energia.mecanica', 'his.brasil.abolicao']
const only = async (page: Page) => Object.values(await storedEvents(page))[0]!
const fits = async (page: Page) => {
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
  expect(await page.locator('main button:visible, main input:visible').evaluateAll((list) => list.filter((element) => element.getBoundingClientRect().height < 47.9 || element.getBoundingClientRect().width < 47.9 || element.scrollWidth > element.clientWidth + 1).map((element) => element.textContent))).toEqual([])
}

test('"I don’t know yet" opens the lesson at once, and nothing calls it a mistake', async ({ page }) => {
  await openWith(page, sessionAt({ concept: 'mat.funcao.quadratica', item: 'arco', kind: 'probe', why: 'first-check' }))
  await button(page, pt.resume).click()
  await button(page, pt.unknown).click()
  await expect.poll(async () => (await shown(page)).kind).toBe('explanation')
  expect((await shown(page)).concept).toBe('mat.funcao.quadratica')
  await expect(page.locator('.feedback')).toHaveCount(0)
  await expect(page.locator('.figure svg').first()).toBeVisible()
  const answers = (await only(page)).filter((event) => event.type === 'answer_submitted')
  expect(answers).toHaveLength(1)
  expect(answers[0]).toMatchObject({ given: null, correct: false })
})

test('a wrong option says why, and the others can be opened', async ({ page }) => {
  await openWith(page, sessionAt({ concept: 'fis.energia.mecanica', item: 'rampa' }))
  await button(page, pt.resume).click()
  await page.locator('.pick:has(input[value="pesado"])').click()
  await button(page, pt.check).click()
  const feedback = page.locator('.feedback--retry')
  await expect(feedback.getByRole('heading', { name: pt.whyWrong })).toBeVisible()
  await expect(feedback.getByRole('heading', { name: pt.likelyCause })).toBeVisible()
  await expect(feedback.locator('dd').first()).toBeHidden()
  await feedback.getByText(pt.otherOptions).click()
  await expect(feedback.locator('dd:visible')).toHaveCount(2)
  await expect(feedback.locator('.report a')).toHaveAttribute('href', /^https:\/\/github\.com\/.+fis\.energia\.mecanica/)
})

test('any lesson opens offline, and its time stays outside the session', async ({ page, context }) => {
  const outside: string[] = []
  page.on('request', (request) => { if (/^https?:/.test(request.url()) && new URL(request.url()).hostname !== 'localhost') outside.push(request.url()) })
  await page.goto('./')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  await page.clock.install()
  await page.reload()
  const today = page.getByText('0 de 60 minutos hoje')
  const before = await page.locator('.home__topic').textContent()
  await button(page, pt.topics).click()
  await page.getByLabel(pt.findTopic).fill('QUADRATICA')
  await expect(page.locator('.topics .topic')).toHaveCount(1)
  await page.locator('[data-concept="mat.funcao.quadratica"]').click()
  await expect(page.locator('.figure svg')).toHaveCount(2)
  await expect(page.locator('.katex-error')).toHaveCount(0)
  // The steps of an example wait until they are asked for.
  await expect(page.locator('.study__solution')).toHaveCount(0)
  await button(page, pt.firstStep).first().click()
  await expect(page.locator('.study__solution > li')).toHaveCount(1)
  await button(page, pt.allSteps).first().click()
  expect(await page.locator('.study__solution > li').count()).toBeGreaterThan(2)
  // Reading for longer than a whole session.
  for (let i = 0; i < 70; i++) { await page.keyboard.press('Shift'); await page.clock.runFor(60_000) }
  await button(page, pt.back).click()
  await button(page, pt.backHome).click()
  await expect.poll(async () => (await only(page)).map(({ type }) => type)).toEqual(['lesson_read'])
  const [read] = await only(page)
  expect(read).toMatchObject({ concept: 'mat.funcao.quadratica' })
  expect((read as { readMs: number }).readMs).toBeGreaterThan(60 * 60_000)
  expect(read).not.toHaveProperty('activeMs')
  await page.reload()
  await expect(button(page, pt.start)).toBeVisible()
  await expect(page.getByText('60 de 60 minutos hoje')).toHaveCount(0)
  if (await today.count()) await expect(today).toBeVisible()
  expect(await page.locator('.home__topic').textContent()).toBe(before)
  await button(page, pt.history).click()
  await expect(page.getByText(/^Lições abertas por escolha: 7\d minutos, fora dos 60\.$/)).toBeVisible()
  expect(outside).toEqual([])
})

test('searches are plain links with the words that are shown, and tell nothing else', async ({ page }) => {
  await page.goto('./')
  for (const concept of samples) {
    await button(page, pt.topics).click()
    await page.locator(`[data-concept="${concept}"]`).click()
    const links = page.locator('.search a')
    await expect(links.first()).toBeVisible()
    for (const link of await links.all()) {
      const address = new URL((await link.getAttribute('href'))!), parameter = address.hostname === 'www.youtube.com' ? 'search_query' : 'q'
      expect(['www.youtube.com', 'www.google.com']).toContain(address.hostname)
      expect([...address.searchParams.keys()]).toEqual([parameter])
      expect(await link.textContent()).toContain(address.searchParams.get(parameter)!)
      await expect(link).toHaveAttribute('target', '_blank')
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    }
    await button(page, pt.back).click()
    await button(page, pt.backHome).click()
  }
})

test('back from a lesson returns to where it was opened', async ({ page }) => {
  await page.goto('./')
  await button(page, pt.topics).click()
  await page.locator('[data-concept="mat.funcao.quadratica"]').click()
  // A lesson leads to the lessons it builds on.
  await page.locator('.lesson__needs button').first().click()
  await expect(page.getByRole('heading', { level: 1 })).not.toHaveText(/quadrática/i)
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(/quadrática/i)
  await page.goBack()
  await expect(page.getByRole('heading', { name: pt.topics, level: 1 })).toBeVisible()
  await page.goBack()
  await expect(button(page, pt.topics)).toBeVisible()
})

for (const style of ['modern', 'aero'] as const) for (const [locale, theme] of [['pt-BR', 'light'], ['en-US', 'dark']] as const) {
  test.describe(`${style} ${theme} ${locale}`, () => {
    test.use({ locale })
    test('topics and lessons are accessible and fit', async ({ page }) => {
      test.slow()
      const w = words[locale]
      await prefer(page, { style, theme })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await page.goto('./')
      const everywhere = async () => {
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
        const size = page.viewportSize()!
        for (const width of [320, 360, 768]) { await page.setViewportSize({ width, height: 800 }); await fits(page) }
        await page.setViewportSize(size)
      }
      await button(page, w.topics).click()
      await expect(page.getByRole('heading', { name: w.topics, level: 1 })).toBeFocused()
      await everywhere()
      for (const concept of samples) {
        await page.locator(`[data-concept="${concept}"]`).click()
        await expect(page.locator('.figure svg').first()).toBeVisible()
        for (const each of await button(page, w.allSteps).all()) await each.waitFor()
        while (await button(page, w.allSteps).count()) await button(page, w.allSteps).first().click()
        await everywhere()
        // Labels stay inside their drawing.
        expect(await page.locator('.figure svg text').evaluateAll((list) => list.filter((text) => { const own = text.getBoundingClientRect(), all = text.closest('svg')!.getBoundingClientRect(); return own.left < all.left - 1 || own.right > all.right + 1 || own.bottom > all.bottom + 1 }).map((text) => text.textContent))).toEqual([])
        await page.goBack()
      }
    })
  })
}
