import { describe, expect, test } from 'vitest'
import { day } from '../../../src/core/time.ts'
import { config } from '../../../src/engine/config.ts'
import { activeToday, replay, standingOf } from '../../../src/engine/state.ts'
import { all, concept, Session } from './fixture.ts'

const one = () => new Session([concept('mat.a', 'matematica', all)])
const stateOf = (session: Session, id = 'mat.a') => session.state.concepts[id]!

describe('mastery', () => {
  test('one right answer is never enough', () => {
    const session = one()
    session.answer('mat.a', 'enem-a')
    expect(stateOf(session).mastered).toBe(-1)
  })
  test('needs two families, one of them in an unfamiliar context', () => {
    const session = one()
    for (let i = 0; i < 8; i++) { session.answer('mat.a', i % 2 ? 'enem-a' : 'enem-c'); session.later(30) }
    expect(stateOf(session).sure[1]).toBeGreaterThan(config.mastery.reach)
    expect(stateOf(session).mastered).toBe(-1)
    session.answer('mat.a', 'enem-b')
    expect(stateOf(session).mastered).toBeGreaterThanOrEqual(1)
  })
  test('repeating one question proves nothing new', () => {
    const session = one()
    for (let i = 0; i < 20; i++) session.answer('mat.a', 'enem-b')
    expect(stateOf(session).mastered).toBe(-1)
  })
  test('answers with a hint are not proof', () => {
    const session = one()
    for (const item of ['a', 'b', 'c', 'a', 'b', 'c']) { session.answer('mat.a', `enem-${item}`, true, { hint: true }); session.later(1) }
    expect(stateOf(session).successes).toEqual([])
    expect(stateOf(session).mastered).toBe(-1)
  })
  test('success at a harder level also proves the easier ones', () => {
    const session = one()
    session.master('mat.a', 'fuvest')
    expect(stateOf(session).mastered).toBeGreaterThanOrEqual(3)
    expect(Object.keys(stateOf(session).seen).some((id) => id.startsWith('enem-'))).toBe(false)
  })
  test('a slip does not remove it, but repeated failure does, and then it has to be proven again', () => {
    const session = one()
    session.master('mat.a', 'enem')
    const level = stateOf(session).mastered
    session.later(5); session.answer('mat.a', 'enem-a', false)
    expect(stateOf(session).mastered).toBe(level)
    for (const item of ['b', 'c', 'a', 'b', 'c']) { session.later(5); session.answer('mat.a', `enem-${item}`, false) }
    expect(stateOf(session).mastered).toBeLessThan(1)
    expect(stateOf(session).successes.every((success) => success.level <= stateOf(session).mastered)).toBe(true)
    expect(stateOf(session).verified).toBe(level)
  })
  test('evidence about related concepts is never enough by itself', () => {
    const session = new Session([concept('mat.a', 'matematica', all), concept('mat.b', 'matematica', all, { prerequisites: [{ id: 'mat.a', level: 'enem' }] }), concept('mat.c', 'matematica', all)])
    session.master('mat.b', 'fuvest')
    expect(stateOf(session).answers).toBe(0)
    expect(stateOf(session).sure[1]).toBeGreaterThan(0.8)
    expect(stateOf(session).mastered).toBe(-1)
    expect(standingOf(session.state.concepts['mat.c'], session.now).standing).toBe('not-assessed')
  })
})

test('the state shown follows the evidence', () => {
  const session = one(), standing = () => standingOf(session.state.concepts['mat.a'], session.now).standing
  expect(standing()).toBe('not-assessed')
  session.answer('mat.a', 'foundation-a', false)
  expect(standing()).toBe('needs-study')
  session.do()
  expect(standing()).toBe('learning')
  session.master('mat.a', 'enem')
  expect(standing()).toBe('mastered')
  session.later(120)
  expect(standing()).toBe('needs-review')
  session.answer('mat.a', 'enem-a')
  expect(standing()).toBe('retained')
})

test('the cause of a mistake becomes clearer with evidence, and a right answer clears it', () => {
  const session = one()
  expect(new Set(Object.values(config.causes.start)).size).toBe(1)
  session.answer('mat.a', 'enem-a', false, { misconception: 'm' })
  const { causes, misconception } = stateOf(session)
  expect(misconception).toBe('m')
  expect(Math.max(...Object.values(causes))).toBe(causes.misconception)
  session.answer('mat.a', 'enem-c')
  expect(stateOf(session).misconception).toBeUndefined()
  expect(stateOf(session).causes).toEqual(config.causes.start)
})

test('what is expected of lessons follows how the student does after them', () => {
  const after = (correct: boolean) => {
    const session = new Session(['mat.a', 'mat.b', 'mat.c', 'mat.d'].map((id) => concept(id, 'matematica', all)))
    for (let i = 0; i < 60; i++) { const plan = session.plan(); if ('end' in plan) session.later(1); else session.do(session.state.concepts[plan.activity.concept]?.justTaught ? correct : false) }
    return session.state.lessonEffect
  }
  expect(after(true)).toBeGreaterThan(1)
  expect(after(false)).toBeLessThan(1)
  expect(after(false)).toBeGreaterThanOrEqual(config.lessonEffect.least)
})

test('someone who forgets between practice sessions gets reviews sooner', () => {
  const stability = (correct: boolean) => {
    const session = new Session([concept('mat.a', 'matematica', ['enem']), ...['his.a', 'his.b', 'his.c', 'his.d', 'his.e', 'his.f'].map((id) => concept(id, 'historia', all))])
    for (const id of ['his.a', 'his.b', 'his.c', 'his.d', 'his.e', 'his.f']) { session.answer(id, 'ita-a'); session.later(4); session.answer(id, 'ita-c', correct); session.later(4) }
    session.master('mat.a', 'enem')
    return { memory: stateOf(session).memory!.stability, surprise: session.state.delayed.surprise }
  }
  const good = stability(true), bad = stability(false)
  expect(bad.surprise).toBeLessThan(0)
  expect(bad.memory).toBeLessThan(good.memory)
})

test('solving something harder gives partial review credit to what it is built on', () => {
  const session = new Session([concept('mat.a', 'matematica', ['foundation', 'enem']), concept('mat.b', 'matematica', all, { prerequisites: [{ id: 'mat.a', level: 'enem' }] })])
  session.master('mat.a', 'enem')
  const before = stateOf(session).memory!
  session.later(10)
  session.answer('mat.b', 'enem-a')
  const after = stateOf(session).memory!
  expect(after.at).toBeGreaterThan(before.at)
  expect(after.at).toBeLessThan(session.now)
})

test('active time counts for the study day, which passes midnight', () => {
  const session = one()
  session.now += 4.5 * 3_600_000 // 23:30
  session.do(true, { minutes: 20 }); session.do(true, { minutes: 20 })
  expect(activeToday(session.state, session.now, config)).toBe(40 * 60_000)
  expect(activeToday(session.state, session.now + day, config)).toBe(0)
})

test('replaying the log gives the live state, also on top of a saved one', () => {
  const session = one()
  for (let i = 0; i < 60; i++) { if ('end' in session.plan()) session.later(1); else session.do(i % 4 > 0) }
  expect(replay(session.events, session.graph)).toEqual(session.state)
  const half = replay(session.events.slice(0, 50), session.graph), copy = structuredClone(half)
  expect(replay(session.events.slice(50), session.graph, config, half)).toEqual(session.state)
  expect(half).toEqual(copy)
})

test('answers to content that no longer exists are kept in the log and ignored', () => {
  const session = one()
  session.answer('mat.a', 'enem-a')
  const known = session.state.concepts
  session.log({ type: 'activity_presented', activity: { ...session.next(), concept: 'mat.gone', item: 'x' } })
  session.log({ type: 'answer_submitted', given: 1, correct: true, activeMs: 1000 })
  expect(session.state.concepts).toEqual(known)
})
