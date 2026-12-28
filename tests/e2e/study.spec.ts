import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'
import type { Item, Pack } from '../../src/knowledge/content.ts'
import { button, contentIndex, doOne, enter, itemOf, openWith, prefer, sessionAt, shown, storedEvents, words } from './helpers.ts'

const pt = words['pt-BR'], en = words['en-US']
const settings = async (page: Page) => { await button(page, pt.settings).click(); await expect(page.getByRole('dialog')).toBeVisible() }
const minute = 60_000

test('a session runs from start to summary, and stops after 60 minutes even inside a question', async ({ page }) => {
  await page.clock.install({ time: new Date('2027-01-04T19:00:00-03:00') })
  await page.goto('./')
  await button(page, pt.start).click()
  for (const right of [true, true, false]) await doOne(page, 'pt-BR', right)
  while (!(await shown(page)).item) await doOne(page, 'pt-BR')
  const last = await shown(page)
  await enter(page, 'pt-BR', false)
  const over = page.getByRole('heading', { name: pt.summaryTitle })
  for (let i = 0; i < 70 && !await over.isVisible(); i++) { await page.keyboard.press('Shift'); await page.clock.runFor(minute) }
  await expect(over).toBeVisible()
  await expect(page.getByText(pt['end-daily-limit'])).toBeVisible()
  await expect(page.getByText('60 minutos', { exact: true })).toBeVisible()
  await button(page, pt.backHome).click()
  await expect(page.getByText(pt.doneToday)).toBeVisible()
  await expect(button(page, pt.start)).toHaveCount(0)
  await page.reload()
  await expect(page.getByText('60 de 60 minutos hoje')).toBeVisible()
  await expect(button(page, pt.start)).toHaveCount(0)
  // The next day, the same question is waiting, with what was entered.
  await page.clock.setSystemTime(new Date('2027-01-05T19:00:00-03:00'))
  await page.reload()
  await button(page, pt.resume).click()
  const again = await shown(page)
  expect([again.concept, again.item, again.seed]).toEqual([last.concept, last.item, last.seed])
  if ((await itemOf(page, again)).type === 'choice') await expect(page.locator('.pick input:checked')).toHaveCount(1)
  else await expect(page.locator('.study__field input')).not.toHaveValue('')
})

test('a reload at any point continues at the same place', async ({ page }) => {
  await page.goto('./')
  await button(page, pt.start).click()
  for (let i = 0; i < 4; i++) {
    const before = await shown(page)
    await page.reload()
    await button(page, pt.resume).click()
    expect(await shown(page)).toEqual(before)
    if (before.item) {
      await enter(page, 'pt-BR', i % 2 === 0)
      await page.locator('.study__actions .button--primary').click()
      await expect(page.locator('.feedback')).toBeVisible()
      const feedback = await page.locator('.feedback').innerText()
      await page.reload()
      await button(page, pt.resume).click()
      await expect(page.locator('.feedback')).toHaveText(feedback, { useInnerText: true })
    }
    await button(page, pt.continue).click()
    await expect.poll(async () => (await shown(page)).id).not.toBe(before.id)
  }
  const events = Object.values(await storedEvents(page))[0]!
  expect(new Set(events.map(({ id }) => id)).size).toBe(events.length)
})

test('switching language mid-session keeps the activity, the typed answer and all progress', async ({ page }) => {
  await openWith(page, sessionAt({ concept: 'mat.contagem', item: 'malha' }))
  await button(page, pt.resume).click()
  const before = await shown(page)
  await page.getByLabel(pt.answerLabel).fill('1,500')
  await expect(page.getByText('Lido como 1,5', { exact: true })).toBeVisible()
  await button(page, pt.pause).click()
  const stored = await storedEvents(page)
  await settings(page)
  await page.getByLabel(pt.language).selectOption('en-US')
  await button(page, en.close).click()
  expect(await storedEvents(page)).toEqual(stored)
  await button(page, en.resume).click()
  expect(await shown(page)).toEqual(before)
  await expect(page.getByLabel(en.answerLabel)).toHaveValue('1,500')
  await expect(page.getByText('Read as 1,500', { exact: true })).toBeVisible()
  await page.reload()
  await expect(button(page, en.resume)).toBeVisible()
})

test('fractions, powers, roots and negative numbers can be entered by touch', async ({ page }) => {
  await openWith(page, sessionAt({ concept: 'mat.contagem', item: 'malha' }))
  await button(page, pt.resume).click()
  const field = page.getByLabel(pt.answerLabel), key = (name: string) => button(page, name)
  await field.click()
  await key(pt.keyMinus).click()
  await page.keyboard.type('3')
  await key(pt.keyFraction).click()
  await page.keyboard.type('4')
  await expect(field).toHaveValue('−3/4')
  await expect(field).toBeFocused()
  await expect(page.getByText('Lido como −0,75')).toBeVisible()
  await field.fill('')
  await page.keyboard.type('2')
  await key(pt.keyPower).click()
  await page.keyboard.type('10')
  await expect(page.getByText('Lido como 1.024')).toBeVisible()
  await field.fill('')
  await key(pt.keyRoot).click()
  await page.keyboard.type('81')
  await expect(page.getByText('Lido como 9', { exact: true })).toBeVisible()
  // In the middle of what is already there.
  await field.evaluate((element: HTMLInputElement) => { element.setSelectionRange(0, 0) })
  await key(pt.keyMinus).click()
  await expect(field).toHaveValue('−√81')
  await field.fill('2^')
  await expect(page.getByText(/^Digite um número/)).toBeVisible()
  await button(page, pt.check).click({ force: true })
  await expect(page.locator('.feedback')).toHaveCount(0)
})

test('a longer answer is compared with a solution', async ({ page }) => {
  const item = (await contentIndex(page)).concepts.find(({ id }) => id === 'red.proposta-de-intervencao')!.items.find(({ type }) => type === 'open')!
  await openWith(page, sessionAt({ concept: 'red.proposta-de-intervencao', item: item.id }))
  await button(page, pt.resume).click()
  await button(page, pt.compare).click({ force: true })
  await expect(page.getByRole('heading', { name: pt.solution })).toHaveCount(0)
  await page.getByLabel(pt.writeAnswer).fill('Minha proposta.')
  await button(page, pt.compare).click()
  await expect(page.getByRole('heading', { name: pt.solution })).toBeVisible()
  await page.locator('.study__rubric .pick').first().click()
  await page.waitForTimeout(600)
  await page.reload()
  await button(page, pt.resume).click()
  await expect(page.getByLabel(pt.writeAnswer)).toHaveValue('Minha proposta.')
  await expect(page.locator('.study__rubric input:checked')).toHaveCount(1)
  await button(page, pt.saveComparison).click()
  await expect(page.getByText(pt.comparedKept)).toBeVisible()
})

test.describe('multistep questions', () => {
  test.use({ serviceWorkers: 'block' })
  test('ask for one number per step', async ({ page }) => {
    // No published question has steps yet, so one is added to what the app loads.
    const answer = (value: string) => ({ answer: value, decimals: 0, rounded: false, bounds: [0, 100] as [number, number], wrong: [] })
    const item: Item = { id: 'steps', family: 'steps', objective: 'ordem', level: 'enem', context: 'familiar', params: { n: { in: [6], format: 'number' } }, let: {}, where: [], uses: [], minutes: 4, type: 'multistep', steps: [{ id: 'one', ...answer('n + 1') }, { id: 'two', ...answer('2 * n') }] }
    const text = { prompt: 'Com [[n]], faça:', solution: 'Some e dobre.', steps: { one: 'O próximo número', two: 'O dobro de \\([[n]]\\)' } }
    const add = (pack: Pack | { concepts: Pack['concepts'] }) => { const concept = pack.concepts.find(({ id }) => id === 'mat.contagem')!; concept.items.push(item); if ('text' in concept) for (const each of Object.values(concept.text)) each.items['steps'] = text; return pack }
    await page.route(/content\/(index|matematica)\.json/, async (route) => { await route.fulfill({ json: add(await (await route.fetch()).json() as Pack) }) })
    await openWith(page, sessionAt({ concept: 'mat.contagem', item: 'steps' }))
    await button(page, pt.resume).click()
    const fields = page.locator('.study__field input')
    await expect(fields).toHaveCount(2)
    await fields.nth(0).fill('7')
    await button(page, pt.check).click({ force: true })
    await expect(page.locator('.feedback')).toHaveCount(0)
    await fields.nth(1).fill('6+6')
    await button(page, pt.check).click()
    await expect(page.locator('.feedback--right')).toContainText('Resposta: 7; 12')
  })
})

test('a complete session works offline after one visit, in both languages, styles and themes', async ({ page, context }) => {
  await page.goto('./')
  await page.evaluate(async () => { await navigator.serviceWorker.ready })
  await context.setOffline(true)
  let running = false
  for (const [locale, scheme, style] of [['pt-BR', 'light', pt.styleAero], ['en-US', 'dark', en.styleAero], ['pt-BR', 'dark', pt.styleModern], ['en-US', 'light', en.styleModern]] as const) {
    const w = words[locale]
    await page.emulateMedia({ colorScheme: scheme })
    await page.reload()
    await page.locator('.home__nav button').last().click()
    await page.locator('select').selectOption(locale)
    await page.getByLabel(style).check()
    await button(page, w.close).click()
    await button(page, running ? w.resume : w.start).click()
    running = true
    for (const right of [true, false, true]) await doOne(page, locale, right)
    await button(page, w.pause).click()
    const images = await page.locator('.scene__stage img').evaluateAll((list) => list.map((image) => (image as HTMLImageElement).naturalWidth))
    expect(images.length).toBe(style === pt.styleAero ? 2 : 0)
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
    const pack = await (await fetch(`content/${name}.json`)).json() as Pack
    return [pack.area, pack.format, pack.concepts.length > 0, pack.concepts.every((concept) => 'pt-BR' in concept.text && 'en-US' in concept.text)]
  })), areas)
  expect(loaded).toEqual(areas.map((area) => [area, '1.0', true, true]))
})

test('two students share nothing, and one can be deleted', async ({ page }) => {
  await page.goto('./')
  await button(page, pt.start).click()
  await doOne(page, 'pt-BR'); await doOne(page, 'pt-BR')
  await button(page, pt.pause).click()
  await settings(page)
  await page.getByLabel(pt.studentName).fill('Ana')
  await page.getByLabel(pt.styleAero).check()
  await button(page, pt.changeStudent).click()
  await page.getByLabel(pt.addStudent).fill('Bia')
  await button(page, pt.add).click()
  await expect(page.locator('.home__today')).toContainText('Bia')
  await expect(page.locator('html')).toHaveAttribute('data-style', 'modern')
  await expect(button(page, pt.start)).toBeVisible()
  const counts = Object.values(await storedEvents(page)).map(({ length }) => length)
  expect(counts).toHaveLength(2)
  expect(Math.min(...counts)).toBe(0)
  // With two students, the app asks who is studying.
  await page.reload()
  await page.getByRole('button', { name: /^Ana/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-style', 'aero')
  await expect(button(page, pt.resume)).toBeVisible()
  await settings(page)
  await button(page, pt.deleteStudent).click()
  await button(page, pt.deleteConfirm).click()
  await expect(page.getByRole('button', { name: /^Bia/ })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Ana/ })).toHaveCount(0)
  expect(Object.values(await storedEvents(page)).map(({ length }) => length)).toEqual([0])
})

test('a copy moves a student to another device and back, with nothing lost', async ({ page, browser, baseURL }) => {
  const save = async (from: Page) => {
    await settings(from)
    const [download] = await Promise.all([from.waitForEvent('download'), button(from, pt.saveCopy).click()])
    expect(download.suggestedFilename()).toMatch(/^mentarium-backup-\d{4}-\d\d-\d\d\.json$/)
    await expect(from.getByText(/^Última cópia salva em/)).toBeVisible()
    await button(from, pt.close).click()
    return { name: download.suggestedFilename(), mimeType: 'application/json', buffer: readFileSync(await download.path()) }
  }
  const load = async (to: Page, file: Awaited<ReturnType<typeof save>>, message: string) => {
    await settings(to)
    await to.getByTestId('copy-file').setInputFiles(file)
    await expect(to.getByText(message)).toBeVisible()
    await to.locator('.copy__found').getByRole('button', { name: pt.openCopy }).click()
    await expect(to.getByRole('dialog')).toBeHidden()
  }
  const answers = async (of: Page) => Object.values(await storedEvents(of)).map((events) => events.filter(({ type }) => type === 'answer_submitted').map(({ id }) => id).sort())

  await page.goto('./')
  await button(page, pt.start).click()
  await doOne(page, 'pt-BR'); await doOne(page, 'pt-BR', false)
  await button(page, pt.pause).click()
  await settings(page); await page.getByLabel(pt.studentName).fill('Ana'); await button(page, pt.close).click()

  const other = await (await browser.newContext({ baseURL: baseURL!, locale: 'pt-BR' })).newPage()
  await other.goto('./')
  await load(other, await save(page), pt.copyNew)
  await expect(other.locator('.home__today')).toContainText('Ana')
  expect(await answers(other)).toContainEqual((await answers(page))[0])
  await button(other, pt.resume).click()
  await doOne(other, 'pt-BR')
  await button(other, pt.pause).click()

  const file = await save(other)
  await load(page, file, pt.copyKnown)
  const merged = await answers(page)
  expect(await answers(other)).toContainEqual(merged[0])
  await load(page, file, pt.copyKnown)
  expect(await answers(page)).toEqual(merged)
  await settings(page)
  await page.getByTestId('copy-file').setInputFiles({ ...file, buffer: Buffer.from('{"app":"other"}') })
  await expect(page.getByText(pt['copy-other-app'])).toBeVisible()
})

test('preferences from before student profiles are kept after the update', async ({ page }) => {
  await prefer(page, { locale: 'en-US', style: 'aero', theme: 'dark', animations: false })
  await page.goto('./')
  await expect(button(page, en.start)).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-style', 'aero')
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  // Later changes live in the profile, and the old copy never overrides them.
  await button(page, en.settings).click()
  await page.getByLabel(en.styleModern).check()
  await button(page, en.close).click()
  await page.waitForTimeout(300)
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-style', 'modern')
})

test('a second window waits, and can take over', async ({ page, context }) => {
  await page.goto('./')
  await button(page, pt.start).click()
  await shown(page)
  const second = await context.newPage()
  await second.goto('./')
  await expect(second.getByText(pt.elsewhereTitle)).toBeVisible()
  await button(second, pt.useHere).click()
  await expect(button(second, pt.resume)).toBeVisible()
  await expect(page.getByText(pt.elsewhereTitle)).toBeVisible()
})

test('a browser that blocks storage still allows studying, and says that nothing is kept', async ({ page }) => {
  await page.addInitScript(() => { IDBFactory.prototype.open = () => { throw new DOMException('blocked', 'SecurityError') } })
  await page.goto('./')
  await expect(page.getByText(pt.noticeTemporary)).toBeVisible()
  await button(page, pt.start).click()
  await doOne(page, 'pt-BR')
})

test('data of a newer version is left untouched', async ({ page }) => {
  await page.goto('./')
  await expect(button(page, pt.start)).toBeVisible()
  await page.goto('unsupported.html')
  await page.evaluate(async () => {
    const name = (await indexedDB.databases()).find((database) => database.name!.startsWith('mentarium-profile-'))!.name!
    await new Promise<void>((resolve) => { const request = indexedDB.open(name, 99); request.onsuccess = () => { request.result.close(); resolve() } })
  })
  await page.goto('./')
  await expect(page.getByText(pt.newerTitle)).toBeVisible()
})
