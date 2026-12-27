/** Students who differ in what they know at the start. See the table in docs/TESTING.md. */
import { expect, test } from 'vitest'
import { areaOf, between, common, graph, isLesson, isReview, levelOf, mean, minutesOf, runOf } from './students.ts'

const expected = (name: Parameters<typeof common>[0], run: Parameters<typeof common>[1]) => {
  const { longestDay, falseAtEnd, heldAfter30Days, betterThanFixed } = common(name, run)
  expect(longestDay).toBeLessThanOrEqual(60 + 1e-6)
  expect(falseAtEnd).toBeLessThan(0.1)
  expect(heldAfter30Days).toBeGreaterThan(0.9)
  expect(betterThanFixed).toBe(true)
}

test('a beginner in everything starts low, and difficulty rises gradually', () => {
  const run = runOf('beginner')
  expected('beginner', run)
  expect(mean(between(run, 0, 7).map((step) => Number(levelOf(step) <= 1)))).toBeGreaterThan(0.9)
  // New concepts keep starting low, so the rise shows inside each concept.
  const rises = [...graph.keys()].map((id) => run.steps.filter(({ activity }) => activity.concept === id).map(levelOf)).filter((list) => list.length >= 9)
    .map((list) => { const third = Math.floor(list.length / 3); return mean(list.slice(-third)) - mean(list.slice(0, third)) })
  expect(rises.length).toBeGreaterThan(30)
  expect(mean(rises)).toBeGreaterThan(0.3)
  expect(run.claims.length).toBeGreaterThan(100)
}, 60_000)

test('strong in maths, weak in humanities: no elementary maths, advanced problems, and most learning elsewhere', () => {
  const run = runOf('strongMaths'), maths = run.steps.filter((step) => areaOf(step) === 'matematica')
  expected('strongMaths', run)
  // Only a few short ones, after wrong answers about the weakest concepts.
  expect(minutesOf(maths.filter((step) => isLesson(step) && levelOf(step) <= 1)) / minutesOf(run.steps)).toBeLessThan(0.005)
  expect(minutesOf(maths.filter((step) => levelOf(step) === 0)) / minutesOf(run.steps)).toBeLessThan(0.005)
  expect(maths.some((step) => step.day < 14 && levelOf(step) >= 3)).toBe(true)
  const lessons = run.steps.filter(isLesson)
  expect(minutesOf(lessons.filter((step) => areaOf(step) !== 'matematica')) / minutesOf(lessons)).toBeGreaterThan(0.8)
}, 60_000)

test('already strong in ENEM content: confirmed quickly, and most time goes to gaps and advanced levels', () => {
  const run = runOf('nearlyReady')
  expected('nearlyReady', run)
  expect(new Set(run.claims.filter(({ day, level }) => day < 60 && level >= 1).map(({ concept }) => concept)).size).toBeGreaterThan(100)
  expect(minutesOf(run.steps.filter((step) => levelOf(step) >= 2)) / minutesOf(run.steps)).toBeGreaterThan(0.6)
  expect(minutesOf(run.steps.filter((step) => isLesson(step) && levelOf(step) <= 1)) / minutesOf(run.steps)).toBeLessThan(0.05)
}, 60_000)

test('missing one prerequisite: it is found and repaired, and what depends on it goes on', () => {
  const run = runOf('missingPrerequisite'), id = 'matematica.000'
  expected('missingPrerequisite', run)
  const repaired = run.claims.find(({ concept, level }) => concept === id && level === 1)!
  expect(run.steps.some((step) => step.activity.concept === id && isLesson(step))).toBe(true)
  expect(repaired).toMatchObject({ right: true })
  expect(repaired.day).toBeLessThan(30)
  for (const { id: next } of graph.get(id)!.unlocks) {
    expect(run.state.concepts[next]!.mastered).toBeGreaterThanOrEqual(1)
    expect(run.claims.find(({ concept }) => concept === next)!.day).toBeGreaterThanOrEqual(repaired.day)
  }
  expect(run.steps.filter(isReview).length).toBeGreaterThan(0)
}, 60_000)
