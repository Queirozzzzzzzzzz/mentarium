/** Students who differ in how they remember or attend. See the table in docs/TESTING.md. */
import { expect, test } from 'vitest'
import type { Run } from '../../../tools/simulation/run.ts'
import { between, common, isReview, minutesOf, runOf } from './students.ts'

test('poor retention: more reviews for each concept, shorter intervals, and new learning goes on', () => {
  const run = runOf('poorRetention'), usual = runOf('poorRetention', { forgetting: 1 }), result = common('poorRetention', run)
  const perConcept = ({ steps, state }: Run) => steps.filter(isReview).length / Object.values(state.concepts).filter(({ mastered }) => mastered >= 0).length
  const interval = ({ state }: Run) => { const all = Object.values(state.concepts).flatMap(({ memory }) => memory ? [memory.stability] : []).sort((a, b) => a - b); return all[all.length >> 1]! }
  expect(result).toMatchObject({ betterThanFixed: true })
  expect(result.longestDay).toBeLessThanOrEqual(60 + 1e-6)
  expect(result.falseAtEnd).toBeLessThan(0.1)
  expect(perConcept(run)).toBeGreaterThan(1.1 * perConcept(usual))
  expect(interval(run)).toBeLessThan(0.75 * interval(usual))
  expect(run.claims.filter(({ day }) => day >= 120).length).toBeGreaterThan(30)
}, 60_000)

test('irregular attendance: days away bring no debt', () => {
  const run = runOf('irregular'), result = common('irregular', run)
  expect(result).toMatchObject({ betterThanFixed: true })
  expect(result.falseAtEnd).toBeLessThan(0.1)
  // The student comes back every 30 days, after two weeks away.
  const back = run.dayMinutes.flatMap((minutes, day) => day > 0 && day % 30 === 0 ? [{ minutes, steps: between(run, day, day + 1) }] : [])
  expect(back.length).toBe(5)
  for (const { minutes, steps } of back) {
    expect(minutes).toBeLessThanOrEqual(60 + 1e-6)
    expect(minutesOf(steps.filter(isReview)) / minutes).toBeLessThan(0.6)
  }
}, 60_000)
