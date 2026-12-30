import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import type { StudyEvent } from '../../../src/core/events.ts'
import { day, minute, studyDay } from '../../../src/core/time.ts'
import { replay } from '../../../src/engine/state.ts'
import { buildGraph } from '../../../src/knowledge/graph.ts'
import { historyOf, statusOf, total, weeksOf } from '../../../src/progress/history.ts'
import { countStandings, progressOf, readinessOf, retentionOf, standings } from '../../../src/progress/metrics.ts'
import { buildIndex, buildPacks, checkContent } from '../../../tools/content/check.ts'
import { loadContent } from '../../../tools/content/load.ts'
import { longHistory } from '../../shared/history.ts'

const now = Date.UTC(2027, 5, 20, 22), offset = -180
const index = buildIndex(buildPacks(checkContent(loadContent(join(import.meta.dirname, '../../../content')))))
const graph = buildGraph(index.concepts)
const { events, state, topics } = longHistory(index, now, offset)

describe('history', () => {
  const at = (iso: string) => Date.parse(iso)
  const activity = (concept: string) => ({ kind: 'exercise' as const, concept, level: 'enem', item: 'i', seed: 1, why: 'practise', terms: { exam: 0, retention: 0, information: 0, depth: 0, minutes: 2, fit: 1 } })
  type Loose = Partial<StudyEvent> & { type: StudyEvent['type']; at: number }
  const log = (list: Loose[]) => list.map((event, i) => ({ id: `d.${i + 1}`, schema: 1, ...event }) as StudyEvent)
  const started = (when: number, utcOffsetMinutes = offset): Loose => ({ type: 'session_started', at: when, session: 's', utcOffsetMinutes, engine: '2', content: '1' } as Loose)

  test('counts what happened, on the day to which it belongs', () => {
    const night = at('2027-06-02T01:30:00-03:00') // Before 04:00, so it still belongs to June 1.
    const { days } = historyOf(log([
      started(at('2027-06-01T23:50:00-03:00')), { type: 'activity_presented', at: at('2027-06-01T23:50:00-03:00'), activity: activity('a') }, { type: 'hint_used', at: night, activeMs: minute }, { type: 'answer_submitted', at: night, given: 1, correct: true, activeMs: 2 * minute },
      { type: 'activity_presented', at: night, activity: activity('b') }, { type: 'answer_submitted', at: night, given: 1, correct: false, activeMs: minute }, { type: 'activity_presented', at: night, activity: activity('b') }, { type: 'answer_submitted', at: night, given: 'x', correct: true, self: true, activeMs: minute }, { type: 'session_completed', at: night, activeMs: 0 },
    ]))
    expect(days).toEqual([{ day: Date.UTC(2027, 5, 1) / day, ms: 5 * minute, readMs: 0, lessons: 0, concepts: ['a', 'b'], completed: true, questions: 2, right: 1, helped: 1, self: 1 }])
  })
  test('a session closed by the next one is partial, and leaves no trace on the new day', () => {
    const { days } = historyOf(log([started(at('2027-06-01T19:00:00-03:00')), { type: 'activity_presented', at: at('2027-06-01T19:00:00-03:00'), activity: activity('a') }, { type: 'session_paused', at: at('2027-06-01T19:05:00-03:00'), activeMs: 5 * minute }, { type: 'session_completed', at: at('2027-06-03T19:00:00-03:00'), activeMs: 0 }]))
    expect(days).toHaveLength(1)
    expect(statusOf(days[0]!.day, days[0], days[0]!.day, days[0]!.day + 2)).toBe('partial')
  })
  test('lessons opened by choice are shown apart, and never as time of the day', () => {
    const read = (when: string): Loose => ({ type: 'lesson_read', at: at(when), concept: 'a', readMs: 8 * minute, utcOffsetMinutes: offset } as Loose)
    // Before any session, inside one, and after it.
    const { days, answers } = historyOf(log([read('2027-05-30T10:00:00-03:00'), started(at('2027-06-01T19:00:00-03:00')), { type: 'session_paused', at: at('2027-06-01T19:05:00-03:00'), activeMs: 5 * minute }, read('2027-06-01T19:20:00-03:00'), { type: 'session_completed', at: at('2027-06-01T20:00:00-03:00'), activeMs: 0 }, read('2027-06-01T21:00:00-03:00')]))
    expect(days.map(({ ms, readMs, completed, concepts }) => [ms, readMs, completed, concepts])).toEqual([[0, 8 * minute, false, []], [5 * minute, 16 * minute, true, []]])
    expect(answers).toEqual([])
    expect(statusOf(days[0]!.day, days[0], days[0]!.day, days[1]!.day)).toBe('partial')
  })
  test('days without study are only named between the first day and today', () => {
    const [first, today] = [100, 110]
    expect([99, 100, 105, 110, 111].map((day) => statusOf(day, undefined, first, today))).toEqual(['outside', 'none', 'none', 'today', 'outside'])
    expect(statusOf(105, undefined, undefined, today)).toBe('outside')
  })
  test('months have whole weeks, starting on Sunday', () => {
    for (let month = 0; month < 48; month++) {
      const weeks = weeksOf(2026, month), days = weeks.flat().filter((day) => day !== undefined)
      expect(weeks.every((week) => week.length === 7)).toBe(true)
      expect(days).toHaveLength(new Date(Date.UTC(2026, month + 1, 0)).getUTCDate())
      for (const week of weeks) for (const [i, number] of week.entries()) if (number !== undefined) expect(new Date(number * day).getUTCDay()).toBe(i)
    }
  })
  test('the time of all days is the time in the log', () => {
    const { days } = historyOf(events)
    expect(days.reduce((sum, { ms }) => sum + ms, 0)).toBe(events.reduce((sum, event) => sum + ('activeMs' in event ? event.activeMs : 0), 0))
    expect(days.at(-1)!.ms).toBe(state.days.at(-1)!.ms)
    expect(days.at(-1)!.day).toBeLessThanOrEqual(studyDay(now, offset))
  })
})

describe('progress', () => {
  const { answers } = historyOf(events), concepts = progressOf(state, graph, answers, now).flatMap((area) => area.concepts)
  const of = (id: string) => concepts.find((concept) => concept.id === id)!

  test('every topic is there once, and all six states can appear', () => {
    expect(concepts.map(({ id }) => id).sort()).toEqual(index.concepts.map(({ id }) => id).sort())
    for (const standing of standings) expect(of(topics[standing]).standing).toBe(standing)
    expect(Object.values(countStandings(concepts)).reduce((sum, count) => sum + count)).toBe(concepts.length)
  })
  test('every number is the same after replaying the log', () => {
    const again = replay(JSON.parse(JSON.stringify(events)) as StudyEvent[], graph)
    expect(again).toEqual(state)
    expect(progressOf(again, graph, historyOf(events).answers, now)).toEqual(progressOf(state, graph, answers, now))
  })
  test('answers are counted from the log', () => {
    const given = events.filter((event) => event.type === 'answer_submitted')
    expect(total(answers)).toEqual({ questions: given.length, right: given.filter(({ correct }) => correct).length, helped: 1, self: 0 })
    expect(concepts.reduce((sum, concept) => sum + concept.answers.questions, 0)).toBe(given.length)
  })
  test('memory is estimated only for what is mastered, and fades', () => {
    for (const { level, recall, reviewAt } of concepts) { expect(recall !== undefined).toBe(level >= 0); expect(reviewAt !== undefined).toBe(level >= 0) }
    expect(of(topics['needs-review']).recall).toBeLessThan(0.9)
    expect(of(topics['needs-review']).reviewAt).toBeLessThan(now)
    expect(of(topics.mastered).reviewAt).toBeGreaterThan(now)
    const later = progressOf(state, graph, answers, now + 30 * day).flatMap((area) => area.concepts)
    expect(retentionOf(later)).toBeLessThan(retentionOf(concepts)!)
    expect(retentionOf([])).toBeUndefined()
  })
  test('the review date is when recall reaches the target', () => {
    const { reviewAt } = of(topics.mastered)
    expect(progressOf(state, graph, answers, reviewAt!).flatMap((area) => area.concepts).find(({ id }) => id === topics.mastered)!.recall).toBeCloseTo(0.9, 6)
  })
  test('readiness counts topics at the level of each exam', () => {
    const readiness = readinessOf(state, graph, concepts)
    expect(readiness.map(({ exam }) => exam)).toEqual(['enem', 'fuvest', 'ita'])
    for (const { ready, total: all } of readiness) expect(ready).toBeLessThanOrEqual(all)
    expect(readiness[0]!.ready).toBeGreaterThan(0)
    expect(readiness[2]!.total).toBeLessThan(readiness[0]!.total)
    const nobody = progressOf(replay([], graph), graph, [], now).flatMap((area) => area.concepts)
    expect(readinessOf(replay([], graph), graph, nobody).every(({ ready }) => ready === 0)).toBe(true)
  })
})
