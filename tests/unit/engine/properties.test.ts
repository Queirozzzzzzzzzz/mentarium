/** Rules that must hold for any history. Histories are random, but the same on every run. */
import { describe, expect, test } from 'vitest'
import { join } from 'node:path'
import type { StudyEvent } from '../../../src/core/events.ts'
import { createRandom, seedFor } from '../../../src/core/random.ts'
import { day, minute } from '../../../src/core/time.ts'
import { config } from '../../../src/engine/config.ts'
import { planNext, reasons } from '../../../src/engine/plan.ts'
import { activeToday, replay } from '../../../src/engine/state.ts'
import { levels } from '../../../src/knowledge/content.ts'
import { buildGraph, isPublished, type ConceptLogic } from '../../../src/knowledge/graph.ts'
import { checkContent } from '../../../tools/content/check.ts'
import { loadContent } from '../../../tools/content/load.ts'
import { syntheticConcepts } from '../../../tools/simulation/curriculum.ts'
import { all, concept, Session } from './fixture.ts'

const seed = checkContent(loadContent(join(import.meta.dirname, '../../../content'))).concepts
const small: ConceptLogic[] = [
  concept('mat.a', 'matematica', all), concept('mat.b', 'matematica', all, { prerequisites: [{ id: 'mat.a', level: 'enem' }] }), concept('mat.c', 'matematica', ['enem', 'ita'], { prerequisites: [{ id: 'mat.b', level: 'enem' }] }),
  concept('his.a', 'historia', ['foundation', 'enem']), concept('fis.a', 'fisica', all, { prerequisites: [{ id: 'mat.a', level: 'foundation' }] }),
]
const synthetic = syntheticConcepts().filter((_, i) => i % 5 === 0)

/** Someone unpredictable: skips days, gives up, uses hints, takes from no time to far too long, and leaves the app open. */
function randomHistory(concepts: ConceptLogic[], seed: number, days = 40): Session {
  const random = createRandom(seedFor('history', seed)), session = new Session(concepts), skill = random()
  for (let n = 0; n < days; n++) {
    for (;;) {
      const plan = session.plan()
      if ('end' in plan) break
      const left = config.time.dailyMinutes - activeToday(session.state, session.now, config) / minute
      const minutes = Math.min(left, 0.1 + random() * 9)
      if (random() < 0.04) { session.log({ type: 'activity_presented', activity: plan.activity }); session.now += minutes * minute; session.log({ type: 'session_paused', activeMs: minutes * minute }); if (random() < 0.5) break; continue }
      session.do(random() < skill, { activity: plan.activity, minutes, hint: random() < 0.1, misconception: random() < 0.2 ? 'm' : '' })
    }
    session.later(random() < 0.25 ? 1 + Math.floor(random() * 12) : 1)
  }
  return session
}
const perDay = (events: StudyEvent[]) => {
  const total = new Map<number, number>()
  for (const event of events) if ('activeMs' in event) { const n = Math.floor((event.at - 7 * 3_600_000) / day); total.set(n, (total.get(n) ?? 0) + event.activeMs / minute) }
  return total
}

describe.each([['small', small, 25], ['synthetic', synthetic, 4], ['seed content', seed, 8]] as const)('with the %s curriculum', (_, concepts, count) => {
  const histories = Array.from({ length: count }, (__, i) => randomHistory([...concepts], i))
  test('no day has more than 60 active minutes', () => {
    for (const { events } of histories) for (const minutes of perDay(events).values()) expect(minutes).toBeLessThanOrEqual(60 + 1e-6)
  })
  test('the same log always gives the same state and plan, whatever the order of the files', () => {
    histories.forEach((history, i) => {
      const again = buildGraph([...concepts].reverse()), state = replay(structuredClone(history.events), again)
      expect(state).toEqual(history.state)
      expect(planNext(state, again, history.now)).toEqual(history.plan())
      if (i < 2) expect(randomHistory([...concepts], i).events).toEqual(history.events)
    })
  })
  test('choosing changes nothing', () => {
    for (const history of histories) { const before = structuredClone(history.state); history.plan(); expect(history.state).toEqual(before) }
  })
  test('every activity exists, has a known reason and follows the rules', () => {
    for (const { events, graph } of histories) {
      let state = replay([], graph)
      for (const event of events) {
        if (event.type === 'activity_presented') {
          const { concept: id, level: name, item, part, kind, why } = event.activity, node = graph.get(id)!, known = state.concepts[id], level = levels.indexOf(name as 'enem')
          expect(reasons).toContain(why)
          if (item) expect(node.concept.items.some((other) => other.id === item && other.level === name)).toBe(true)
          else expect([...node.concept.explanations, ...node.concept.examples].some((other) => other.id === part)).toBe(true)
          // What is mastered is only reviewed. A lesson needs new evidence of a gap, and a level above.
          if (known && level <= known.mastered) expect(kind === 'review' || why === 'check-prerequisite').toBe(true)
          if (!item) expect(known!.pending === 'help' || known!.taught !== 'nothing').toBe(true)
          expect(event.activity.terms.minutes).toBeGreaterThan(0)
        }
        state = replay([event], graph, config, state)
      }
    }
  })
  test('time away never makes a day longer or adds a debt', () => {
    for (const history of histories) for (const away of [1, 10, 100, 400]) {
      const now = history.now + away * day
      const left = planNext({ ...history.state, days: [{ day: Math.floor((now - 7 * 3_600_000) / day), ms: 59 * minute, reviewMs: 0 }] }, history.graph, now)
      expect(left).toEqual({ end: 'daily-limit' })
    }
  })
})

test('language is not an input: texts never reach the engine', () => {
  const published = seed.filter(isPublished)
  expect(published.length).toBeGreaterThan(0)
  const translated = published.map((item) => ({ ...item, text: { 'pt-BR': item.text['en-US'], 'en-US': item.text['pt-BR'] } }))
  expect(randomHistory(translated, 1).events).toEqual(randomHistory(published, 1).events)
})
