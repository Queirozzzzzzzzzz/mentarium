import { expect, type Page } from '@playwright/test'
import type { Activity, StudyEvent } from '../../src/core/events.ts'
import type { Locale } from '../../src/i18n/index.ts'
import type { ContentIndex, Item } from '../../src/knowledge/content.ts'
import { enUS } from '../../src/ui/messages/en-US.ts'
import { ptBR } from '../../src/ui/messages/pt-BR.ts'
import { entryFor } from '../shared/answers.ts'
import { addEvents, readEvents } from '../shared/sessions.ts'

export const words = { 'pt-BR': ptBR, 'en-US': enUS } as const
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
/** Preferences as versions before student profiles stored them. The first profile receives them. */
export const prefer = (page: Page, preferences: object) => page.addInitScript((value) => { localStorage.setItem('mentarium-preferences', value) }, JSON.stringify(preferences))

let index: Promise<ContentIndex> | undefined
export const contentIndex = (page: Page) => (index ??= page.request.get('content/index.json').then((response) => response.json() as Promise<ContentIndex>))
export async function itemOf(page: Page, { concept, item }: Pick<Activity, 'concept' | 'item'>): Promise<Item> {
  return (await contentIndex(page)).concepts.find(({ id }) => id === concept)!.items.find(({ id }) => id === item)!
}

export type Shown = Activity & { id: string; stage: 'activity' | 'feedback' }
/** What the study screen shows now. */
export async function shown(page: Page): Promise<Shown> {
  await expect(page.locator('[data-activity] .study__title')).toBeVisible()
  return JSON.parse((await page.locator('[data-activity]').getAttribute('data-activity'))!) as Shown
}

/** Enters an answer, without checking it. */
export async function enter(page: Page, locale: Locale, right = true): Promise<void> {
  const activity = await shown(page), entry = entryFor(await itemOf(page, activity), activity.seed!, locale, right)
  if ('option' in entry) await page.locator(`.pick:has(input[value="${entry.option}"])`).click()
  else if ('typed' in entry) for (const [i, typed] of entry.typed.entries()) await page.locator('.study__field input').nth(i).fill(typed)
  else {
    await page.locator('textarea').fill('Uma resposta escrita. A written answer.')
    await button(page, words[locale].compare).click()
    for (const point of await page.locator('.study__rubric .pick').all()) await point.click()
  }
}
/** Does one activity completely, and waits for what follows. */
export async function doOne(page: Page, locale: Locale, right = true): Promise<Shown> {
  const w = words[locale], activity = await shown(page)
  if (activity.item && activity.stage === 'activity') {
    await enter(page, locale, right)
    await page.locator('.study__actions .button--primary').click()
    await expect(page.locator(right ? '.feedback--right' : '.feedback--retry')).toBeVisible()
  }
  await button(page, w.continue).click()
  await expect.poll(async () => page.locator('[data-activity]').getAttribute('data-activity', { timeout: 500 }).then((value) => value !== null && (JSON.parse(value) as Shown).id, () => 'over')).not.toBe(activity.id)
  return activity
}

/** Opens the app with these events in the profile, as if they had happened before. */
export async function openWith(page: Page, events: StudyEvent[]): Promise<void> {
  await page.goto('./')
  await expect(page.locator('.home__topic')).toBeVisible()
  await page.evaluate(addEvents, events)
  await page.reload()
}
export { sessionAt } from '../shared/sessions.ts'
/** The events of every profile, read directly from the databases. */
export const storedEvents = (page: Page) => page.evaluate(readEvents)
