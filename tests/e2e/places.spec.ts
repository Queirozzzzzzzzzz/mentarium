import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { inOrder } from '../../src/core/events.ts'
import { minute, studyDay } from '../../src/core/time.ts'
import { replay } from '../../src/engine/state.ts'
import { buildGraph } from '../../src/knowledge/graph.ts'
import { historyOf, statusOf, total } from '../../src/progress/history.ts'
import { countStandings, progressOf, readinessOf, retentionOf, standings } from '../../src/progress/metrics.ts'
import { growthOf, worldOf } from '../../src/world/growth.ts'
import { longHistory } from '../shared/history.ts'
import { button, contentIndex, openWith, prefer, storedEvents, words } from './helpers.ts'

const pt = words['pt-BR']
const now = new Date('2027-06-20T19:00:00-03:00')
/** The app with months of study behind it, and a clock that stands still. */
async function withHistory(page: Page) {
  const index = await contentIndex(page), past = longHistory(index, now.getTime() - 60 * minute, -now.getTimezoneOffset())
  await page.clock.setFixedTime(now)
  await openWith(page, past.events)
  return { ...past, index, graph: buildGraph(index.concepts) }
}

test('every number in Progress matches a replay of what is stored', async ({ page }) => {
  const { graph } = await withHistory(page)
  await button(page, pt.progress).click()
  const events = inOrder(Object.values(await storedEvents(page))[0]!), state = replay(events, graph), { answers } = historyOf(events)
  const areas = progressOf(state, graph, answers, now.getTime()), concepts = areas.flatMap((area) => area.concepts), counts = countStandings(concepts)
  for (const standing of standings) {
    expect(counts[standing]).toBeGreaterThan(0)
    await expect(page.locator(`.legend [data-standing="${standing}"] strong`)).toHaveText(String(counts[standing]))
    await expect(page.locator(`.topic[data-standing="${standing}"]`)).toHaveCount(counts[standing])
  }
  const all = total(answers), today = studyDay(now.getTime(), -now.getTimezoneOffset()), recent = total(answers.filter(({ day }) => day > today - 30))
  const lines = page.locator('.section', { has: page.getByRole('heading', { name: pt.answersTitle, exact: true }) }).locator('dd')
  for (const [i, { right, questions }] of [recent, all].entries()) await expect(lines.nth(i)).toContainText(`${right} certas de ${questions}`)
  await expect(page.locator('[data-figure=retention]')).toContainText(`${Math.round(100 * retentionOf(concepts)!)}%`)
  for (const { exam, ready, total: of } of readinessOf(state, graph, concepts)) await expect(page.locator(`[data-figure=${exam}] dd`)).toHaveText(of === 0 ? pt.readinessNone : `${ready} de ${of} assuntos no nível da prova`)
  for (const { area, concepts: own } of areas) await expect(page.locator(`[data-area=${area}] h3`)).toContainText(`${own.filter(({ level }) => level >= 0).length} de ${own.length} dominados`)
})

test('measured, estimated and official information is told apart', async ({ page }) => {
  await withHistory(page)
  await button(page, pt.progress).click()
  const tags = [[pt.answersTitle, pt.tagMeasured], [pt.mapTitle, pt.tagEstimate], [pt.retentionTitle, pt.tagEstimate], [pt.readinessTitle, pt.tagIndicator], [pt.officialTitle, pt.tagOfficial]] as const
  for (const [title, tag] of tags) await expect(page.locator('.section', { has: page.getByRole('heading', { name: title, exact: true }) }).locator('.section__tag')).toHaveText(tag)
  const looks = await page.locator('.section__tag').evaluateAll((list) => list.map((tag) => { const { color, borderTopStyle, borderTopWidth } = getComputedStyle(tag); return [color, borderTopStyle, borderTopWidth].join() }))
  expect(new Set(looks).size).toBe(4)
})

test('the calendar shows every day as it was', async ({ page }) => {
  await withHistory(page)
  await button(page, pt.history).click()
  const { days } = historyOf(inOrder(Object.values(await storedEvents(page))[0]!)), records = new Map(days.map((day) => [day.day, day])), today = studyDay(now.getTime(), -now.getTimezoneOffset())
  const found = new Set<string>()
  for (let month = 5; month >= 3; month--) {
    const first = Date.UTC(2027, month, 1) / 86_400_000, length = new Date(Date.UTC(2027, month + 1, 0)).getUTCDate()
    const expected = Array.from({ length }, (_, i) => statusOf(first + i, records.get(first + i), days[0]!.day, today))
    await expect.poll(() => page.locator('.calendar td[data-status]').evaluateAll((list) => list.map((cell) => (cell as HTMLElement).dataset['status']))).toEqual(expected)
    for (const status of expected) found.add(status)
    for (const record of days.filter(({ day }) => day >= first && day < first + length)) {
      const line = page.locator(`[data-day="${record.day}"]`)
      await expect(line).toContainText(`${Math.floor(record.ms / minute)} minuto`)
      if (record.questions > 0) await expect(line).toContainText(`Questões: ${record.questions}. Certas: ${record.right}.`)
    }
    await button(page, pt.previousMonth).click()
  }
  expect([...found].sort()).toEqual(['completed', 'none', 'outside', 'partial', 'today'])
  // Nothing counts, blames or celebrates days in a row.
  await expect(page.locator('main')).not.toContainText(/sequência|perdid|falt|atras/i)
})

/** Everything the world shows, as the screen has it. */
async function shownWorld(page: Page) {
  await expect(page.locator('canvas[data-drawn=true]')).toBeVisible()
  return {
    xp: Number(await page.locator('[data-xp]').getAttribute('data-xp')),
    regions: Object.fromEntries(await page.locator('[data-region]').evaluateAll((list) => (list as HTMLElement[]).map(({ dataset }) => [dataset['region']!, Number(dataset['stage'])]))),
    stage: await page.locator('.world__about li').first().getAttribute('data-stage'),
    achievements: await page.locator('[data-achievement]').allTextContents(),
    picture: await page.locator('.landscape canvas').evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL()),
  }
}

test('the world follows from the log, and is the same after moving to another device', async ({ page, browser }) => {
  const { graph } = await withHistory(page)
  await button(page, pt.world).click()
  const here = await shownWorld(page), growth = growthOf(inOrder(Object.values(await storedEvents(page))[0]!), graph), { stage, regions } = worldOf(growth.achievements)
  expect(here).toMatchObject({ xp: growth.xp, regions, stage: String(stage) })
  expect(here.xp).toBeGreaterThan(0)
  expect(here.achievements).toHaveLength(Object.keys(growth.achievements).filter((id) => !/^(region|stage)-/.test(id)).length)

  await button(page, pt.backHome).click()
  await button(page, pt.settings).click()
  const [download] = await Promise.all([page.waitForEvent('download'), button(page, pt.saveCopy).click()])
  const copy = await download.path()

  const other = await browser.newContext({ locale: 'pt-BR', viewport: page.viewportSize()! }), there = await other.newPage()
  await there.goto('./')
  await button(there, pt.settings).click()
  await there.locator('input[type=file]').setInputFiles(copy)
  await there.locator('.copy__found .button--primary').click()
  await expect(there.locator('dialog')).toBeHidden()
  await button(there, pt.world).click()
  expect(await shownWorld(there)).toEqual(here)
  await other.close()
})

test('a region tells what made it grow', async ({ page }) => {
  await withHistory(page)
  await button(page, pt.world).click()
  const region = page.locator('[data-region=matematica]')
  await region.click()
  await expect(region).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.world__about h3')).toHaveText(pt['area-matematica'])
  await expect(page.locator('.world__about li')).toHaveCount(Number(await region.getAttribute('data-stage')) - 1)
  await expect(page.locator('.world__about li small').first()).toContainText('2027')
  await page.locator('[data-region=fisica]').click()
  await expect(page.locator('.world__about')).toContainText(pt.regionEmpty)
})

test('turning the world off hides it everywhere, and turning it on brings all of it back', async ({ page }) => {
  await withHistory(page)
  await button(page, pt.world).click()
  const before = await shownWorld(page)
  await page.goBack()
  const next = await page.locator('.home__topic').textContent()
  const toggle = async () => { await button(page, pt.settings).click(); await page.locator('.pick', { hasText: pt.worldSetting }).click(); await button(page, pt.close).click() }
  await toggle()
  await expect(button(page, pt.world)).toHaveCount(0)
  await expect(page.locator('body')).not.toContainText('XP')
  await expect(page.locator('.home__topic')).toHaveText(next!)
  await expect(button(page, pt.progress)).toBeVisible()
  await toggle()
  await button(page, pt.world).click()
  expect(await shownWorld(page)).toEqual(before)
})

test('a topic opens by touch at 360 px and tells what is known about it', async ({ page }, { project }) => {
  await page.setViewportSize({ width: 360, height: 740 })
  const { topics } = await withHistory(page)
  await button(page, pt.progress).click()
  for (const standing of standings) {
    const topic = page.locator(`[data-concept="${topics[standing]}"]`)
    if (project.name === 'mobile') await topic.tap(); else await topic.click()
    await expect(topic).toHaveAttribute('aria-expanded', 'true')
    await expect(page.locator('.topic__details', { hasText: pt[`standing-${standing}`] }).first()).toBeVisible()
    expect((await topic.boundingBox())!.height).toBeGreaterThanOrEqual(48)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
})

for (const style of ['modern', 'aero'] as const) for (const [locale, theme] of [['pt-BR', 'light'], ['en-US', 'dark']] as const) {
  test.describe(`${style} ${theme} ${locale}`, () => {
    test.use({ locale })
    test('history and progress are accessible and fit', async ({ page }) => {
      const w = words[locale]
      await prefer(page, { style, theme })
      await page.emulateMedia({ reducedMotion: 'reduce' })
      const { topics } = await withHistory(page)
      for (const place of ['history', 'progress', 'world'] as const) {
        await button(page, w[place]).click()
        await expect(page.getByRole('heading', { name: w[place], level: 1 })).toBeFocused()
        if (place === 'progress') await page.locator(`[data-concept="${topics.mastered}"]`).click()
        if (place === 'world') { await expect(page.locator('canvas[data-drawn=true]')).toBeVisible(); await page.locator('[data-region=matematica]').click() }
        expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([])
        for (const width of [320, 768]) {
          await page.setViewportSize({ width, height: 800 })
          expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0)
          expect(await page.locator('main button:visible').evaluateAll((list) => list.filter((element) => element.getBoundingClientRect().height < 47.9 || element.getBoundingClientRect().width < 47.9 || element.scrollWidth > element.clientWidth + 1).map((element) => element.textContent))).toEqual([])
        }
        await page.goBack()
        await expect(button(page, w[place])).toBeVisible()
      }
    })
  })
}
