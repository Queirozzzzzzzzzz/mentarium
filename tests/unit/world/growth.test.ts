import { describe, expect, test } from 'vitest'
import type { StudyEvent } from '../../../src/core/events.ts'
import { createRandom, seedFor } from '../../../src/core/random.ts'
import { day, minute } from '../../../src/core/time.ts'
import { world } from '../../../src/world/config.ts'
import { growthOf, isEvidence, levelOf, worldOf } from '../../../src/world/growth.ts'
import { all, concept, Session } from '../engine/fixture.ts'

const concepts = [concept('mat.a', 'matematica', all), concept('mat.b', 'matematica', all, { prerequisites: [{ id: 'mat.a', level: 'enem' }] }), concept('his.a', 'historia', ['foundation', 'enem']), concept('fis.a', 'fisica', all)]
const student = () => new Session(concepts)
const of = (session: Session, count = session.events.length) => growthOf(session.events.slice(0, count), session.graph)

describe('XP', () => {
  test('1,000 repeated easy answers earn nothing', () => {
    const fresh = student()
    for (let i = 0; i < 1000; i++) fresh.answer('mat.a', 'foundation-a')
    expect(of(fresh)).toEqual({ xp: 0, gains: [], achievements: {} })

    const advanced = student()
    advanced.master('mat.a', 'enem')
    const before = of(advanced)
    expect(before.xp).toBeGreaterThan(0)
    for (let i = 0; i < 1000; i++) advanced.answer('mat.a', `foundation-${'abc'[i % 3]!}`)
    expect(of(advanced)).toEqual(before)
  })

  test('each level of a concept pays once, more for what costs more, and says whether it was already known', () => {
    const session = student()
    session.master('mat.a', 'fuvest')
    const mastered = of(session).gains.filter(({ kind }) => kind === 'mastered')
    expect(mastered.map(({ level }) => level)).toEqual([0, 1, 2, 3])
    expect(mastered.map(({ xp }) => xp)).toEqual([0, 1, 2, 3].map((level) => 8 * world.xp.perMinute * world.xp.levelFactor[level]!))
    expect(mastered.every(({ known }) => known)).toBe(true)

    const taught = student()
    taught.do(true, { activity: { kind: 'explanation', concept: 'mat.a', level: 'enem', part: 'first', why: 'explain', terms: { exam: 0, retention: 0, information: 0, depth: 0, minutes: 2, fit: 1 } } })
    taught.master('mat.a', 'enem')
    expect(of(taught).gains.some(({ kind }) => kind === 'mastered')).toBe(true)
    expect(of(taught).gains.every(({ known }) => !known)).toBe(true)
  })

  test('forgetting takes nothing away, and learning it again does not pay twice', () => {
    const session = student()
    session.master('mat.a', 'enem')
    const before = of(session)
    session.later(1)
    for (let i = 0; session.state.concepts['mat.a']!.mastered >= 0; i++) { expect(i).toBeLessThan(60); session.answer('mat.a', `enem-${'abc'[i % 3]!}`, false); if (i % 3 === 2) session.later(1) }
    expect(of(session)).toEqual(before)
    session.later(25)
    session.master('mat.a', 'enem')
    const mastered = of(session).gains.filter(({ kind }) => kind !== 'retained')
    expect(mastered).toEqual(before.gains)
  })

  test('remembering after a long time pays about half, once', () => {
    const session = student()
    session.master('mat.a', 'enem')
    const { xp } = of(session)
    session.later(30)
    session.answer('mat.a', 'enem-a')
    const retained = of(session).gains.filter(({ kind }) => kind === 'retained')
    expect(retained.length).toBeGreaterThan(0)
    expect(of(session).xp - xp).toBe(retained.reduce((sum, gain) => sum + gain.xp, 0))
    for (const { level, xp: paid } of retained) expect(paid).toBe(Math.round(8 * world.xp.perMinute * world.xp.levelFactor[level]! * world.xp.retained))
    const after = of(session)
    for (let i = 0; i < 5; i++) { session.later(30); session.answer('mat.a', 'enem-b') }
    expect(of(session).gains.filter(({ kind }) => kind === 'retained')).toEqual(after.gains.filter(({ kind }) => kind === 'retained'))
  })

  test('for any history, nothing ever decreases, no reward comes twice, and every reward has its evidence', () => {
    for (let seed = 0; seed < 12; seed++) {
      const random = createRandom(seedFor('world', seed)), session = student(), skill = 0.4 + random() * 0.6
      for (let n = 0; n < 60; n++) {
        for (let i = 0; i < 8; i++) { const plan = session.plan(); if ('end' in plan) break; session.do(random() < skill, { activity: plan.activity, minutes: 0.5 + random() * 4, hint: random() < 0.15 }) }
        session.later(random() < 0.1 ? 40 : 1)
      }
      const full = of(session), keys = full.gains.map(({ kind, concept, level }) => `${kind} ${concept} ${level}`)
      expect(new Set(keys).size).toBe(keys.length)
      const answers = new Map<number, string>()
      let shown = ''
      for (const event of session.events) { if (event.type === 'activity_presented') shown = event.activity.concept; else if (event.type === 'answer_submitted' && event.correct) answers.set(event.at, shown) }
      for (const { at, concept } of [...full.gains, ...Object.values(full.achievements)]) expect(answers.get(at)).toBe(concept)
      let xp = 0, seen = worldOf({})
      for (let count = 0; count <= session.events.length; count += 97) {
        const part = of(session, count), then = worldOf(part.achievements)
        expect(part.xp).toBeGreaterThanOrEqual(xp)
        expect(full.achievements).toMatchObject(part.achievements)
        expect(then.stage).toBeGreaterThanOrEqual(seen.stage)
        for (const [area, stage] of Object.entries(then.regions)) expect(stage).toBeGreaterThanOrEqual(seen.regions[area as 'fisica'])
        xp = part.xp; seen = then
      }
      expect(full.xp).toBeGreaterThan(0)
    }
  }, 60_000)

  test('levels follow total XP', () => {
    expect(levelOf(0)).toEqual({ level: 0, from: 0, next: world.levels[1] })
    expect(levelOf(world.levels[3]! - 1).level).toBe(2)
    expect(levelOf(world.levels[3]!).level).toBe(3)
    expect(levelOf(1e9)).toEqual({ level: world.levels.length - 1, from: world.levels.at(-1), next: undefined })
  })
})

describe('achievements', () => {
  test('a hard problem counts only when solved without help and checked by the app', () => {
    const helped = student()
    helped.answer('mat.a', 'ita-a', true, { hint: true })
    helped.answer('mat.a', 'fuvest-a', false)
    expect(of(helped).achievements).toEqual({})
    const session = student()
    session.answer('mat.a', 'ita-a')
    expect(of(session).achievements).toEqual({ 'solved-ita': { at: session.now, concept: 'mat.a', level: 4 } })
    const self = session.events.map((event): StudyEvent => (event.type === 'answer_submitted' ? { ...event, self: true } : event))
    expect(growthOf(self, session.graph).achievements).toEqual({})
  })
  test('remembering counts from the last question about the same topic', () => {
    const session = student()
    session.answer('his.a', 'enem-a')
    session.later(world.rememberedDays - 1); session.answer('his.a', 'enem-b')
    expect(of(session).achievements['remembered-1']).toBeUndefined()
    session.later(world.rememberedDays); session.now += minute; session.answer('his.a', 'enem-c')
    expect(of(session).achievements['remembered-1']).toEqual({ at: session.now, concept: 'his.a', level: 1 })
  })
})

describe('the world', () => {
  test('starts as an open meadow, and each area grows its own region', () => {
    expect(worldOf({}).stage).toBe(1)
    expect(new Set(Object.values(worldOf({}).regions))).toEqual(new Set([1]))
    const session = student()
    session.master('mat.a', 'ita')
    const { stage, regions } = worldOf(of(session).achievements)
    expect(stage).toBeGreaterThan(1)
    expect(regions.matematica).toBeGreaterThan(2)
    expect(regions).toEqual({ ...worldOf({}).regions, matematica: regions.matematica })
  })
  test('reads only well-formed evidence', () => {
    expect(isEvidence({ at: 1, concept: 'a', level: 2 })).toBe(true)
    for (const value of [null, 'x', {}, { at: 'x', concept: 'a', level: 1 }, { at: 1, concept: 'a', level: 9 }, { at: NaN, concept: 'a', level: 1 }]) expect(isEvidence(value)).toBe(false)
  })
  test('three years of study are read quickly', () => {
    const session = student()
    for (let n = 0; n < 3 * 365; n++) { for (let i = 0; i < 12; i++) session.answer(concepts[i % 4]!.id, 'enem-a', i % 5 !== 0); session.now += day }
    const started = performance.now()
    of(session)
    expect(performance.now() - started).toBeLessThan(2000)
  })
})
