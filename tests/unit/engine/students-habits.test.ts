/** Students who differ in how they learn or answer. See the table in docs/TESTING.md. */
import { expect, test } from 'vitest'
import type { Item } from '../../../src/knowledge/content.ts'
import type { Step } from '../../../tools/simulation/run.ts'
import { between, common, graph, isLesson, mean, runOf } from './students.ts'

test('changing learning speed: more help while learning is slow, and less when it speeds up again', () => {
  const run = runOf('changingSpeed'), result = common('changingSpeed', run)
  expect(result).toMatchObject({ betterThanFixed: true })
  expect(result.longestDay).toBeLessThanOrEqual(60 + 1e-6)
  expect(result.falseAtEnd).toBeLessThan(0.1)
  const help = [0, 60, 120].map((from) => between(run, from, from + 60).filter(isLesson).length / run.claims.filter(({ day }) => day >= from && day < from + 60).length)
  expect(help[1]).toBeGreaterThan(help[0]!)
  expect(help[1]).toBeGreaterThan(1.2 * help[2]!)
}, 60_000)

test('a slow or fast reader changes the expected time within a few sessions', () => {
  for (const speed of [0.6, 1.8]) {
    const run = runOf('changingSpeed', { speed }, { days: 5 })
    expect(Math.abs(run.state.pace / speed - 1)).toBeLessThan(0.25)
    expect(Math.max(...run.dayMinutes)).toBeLessThanOrEqual(60 + 1e-6)
  }
}, 60_000)

test('a lucky guesser is not left with false mastery, and gets questions that are hard to guess', () => {
  const run = runOf('luckyGuesser'), result = common('luckyGuesser', run)
  expect(result).toMatchObject({ betterThanFixed: true })
  expect(result.longestDay).toBeLessThanOrEqual(60 + 1e-6)
  expect(result.falseAtEnd).toBeLessThan(0.1)
  const strong = (item: Item) => item.type !== 'choice' || item.context === 'unfamiliar'
  const optionsFor = ({ activity }: Step) => graph.get(activity.concept)!.concept.items.filter(({ level }) => level === activity.level)
  const asked = run.steps.filter((step) => !isLesson(step)), share = (list: Item[]) => list.filter(strong).length / list.length
  const chosen = mean(asked.map((step) => Number(strong(optionsFor(step).find(({ id }) => id === step.activity.item)!))))
  expect(chosen).toBeGreaterThan(mean(asked.map((step) => share(optionsFor(step)))))
}, 60_000)

test('pure guessing masters almost nothing', () => {
  // This student never learns, so every claim is false.
  const run = runOf('luckyGuesser', { learning: () => 0, luck: 1 })
  const standing = Object.values(run.state.concepts).filter(({ mastered }) => mastered >= 0).length
  expect(standing / graph.size).toBeLessThan(0.03)
}, 60_000)
