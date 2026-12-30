import { describe, expect, test } from 'vitest'
import { day, minute } from '../../../src/core/time.ts'
import { defaultTargets } from '../../../src/exams/targets.ts'
import { config } from '../../../src/engine/config.ts'
import { planNext, reasons, valuesOf } from '../../../src/engine/plan.ts'
import { buildGraph, isPublished } from '../../../src/knowledge/graph.ts'
import { createTranslator } from '../../../src/i18n/index.ts'
import { enUS } from '../../../src/ui/messages/en-US.ts'
import { ptBR } from '../../../src/ui/messages/pt-BR.ts'
import { reasonMessage } from '../../../src/ui/reasons.ts'
import { all, concept, Session, start } from './fixture.ts'

const one = () => new Session([concept('mat.a', 'matematica', all)])
/** Works until this reason appears. */
function reach(session: Session, why: string, correct: (step: number) => boolean) {
  for (let i = 0; i < 40; i++) {
    const plan = session.plan()
    if ('end' in plan) { session.later(1); continue }
    if (plan.activity.why === why) return plan.activity
    session.do(correct(i))
  }
  throw new Error(`"${why}" never appeared`)
}

describe('teaching', () => {
  test('starts by checking, never by explaining', () => {
    expect(one().next()).toMatchObject({ kind: 'probe', why: 'first-check' })
  })
  test('what is already known gets no lesson', () => {
    const session = one(), kinds = new Set<string>()
    for (let i = 0; i < 120; i++) { if ('end' in session.plan()) session.later(1); else kinds.add(session.do().kind) }
    expect(session.state.concepts['mat.a']!.mastered).toBe(4)
    expect([...kinds].sort()).toEqual(['probe', 'review'])
  })
  test('a gap is explained, shown and then practised', () => {
    const session = one()
    session.do(false)
    expect(session.do()).toMatchObject({ kind: 'explanation', why: 'explain', part: 'first' })
    expect(session.do()).toMatchObject({ kind: 'example', why: 'show-example' })
    expect(session.next()).toMatchObject({ kind: 'exercise', why: 'practise' })
  })
  test('a recognised misconception gets the explanation that repairs it', () => {
    const session = one()
    session.do(false, { misconception: 'm' })
    expect(session.next()).toMatchObject({ kind: 'explanation', why: 'repair-misconception', part: 'second' })
  })
  test('one slip after good answers is not taught again', () => {
    const session = one()
    session.master('mat.a', 'foundation')
    session.answer('mat.a', 'foundation-a', false)
    session.later(1)
    expect(session.next().kind).not.toBe('explanation')
  })
  test('two lessons that did not work change the strategy, and three make the concept rest, longer each time', () => {
    const session = one()
    const activity = reach(session, 'new-strategy', () => false)
    expect(activity.kind).toBe('explanation')
    const rests: number[] = []
    for (let i = 0; i < 80 && rests.length < 3; i++) {
      const known = session.state.concepts['mat.a']!
      if (known.restUntil > session.now) { rests.push(Math.round((known.restUntil - session.now) / day)); expect(session.plan()).toEqual({ end: 'nothing-worth-it' }); session.later(rests.at(-1)! + 1) }
      else if ('end' in session.plan()) session.later(1)
      else session.do(false)
    }
    expect(rests[1]).toBeGreaterThan(rests[0]!)
    expect(rests[2]).toBeGreaterThan(rests[1]!)
  })
  test('a doubtful prerequisite is checked, repaired, and then the topic resumes', () => {
    const session = new Session([concept('mat.a', 'matematica', ['foundation', 'enem']), concept('mat.b', 'matematica', ['enem'], { prerequisites: [{ id: 'mat.a', level: 'enem' }] })])
    session.master('mat.a', 'enem')
    for (const item of ['a', 'b']) session.answer('mat.b', `enem-${item}`, false)
    expect(reach(session, 'check-prerequisite', () => false)).toMatchObject({ kind: 'probe', concept: 'mat.a', onBehalfOf: 'mat.b' })
    session.do(false)
    const repaired = Array.from({ length: 25 }, () => { for (let i = 0; i < 40 && 'end' in session.plan(); i++) session.later(1); return session.do() })
    expect(repaired.some((activity) => activity.concept === 'mat.a' && activity.kind !== 'review')).toBe(true)
    expect(session.state.concepts['mat.b']!.mastered).toBe(1)
  })
})

describe('"I don\u2019t know yet"', () => {
  test('brings the lesson at once, even for a topic never seen', () => {
    const session = new Session([concept('mat.a', 'matematica', all), concept('his.a', 'historia', all)])
    const asked = session.do(false, { unknown: true, minutes: 0.1 })
    expect(session.next()).toMatchObject({ kind: 'explanation', concept: asked.concept, level: asked.level, why: 'explain' })
  })
  test('is never taken for a slip, a guess, a mistake or a sign of speed', () => {
    const session = one(), other = one()
    for (const it of [session, other]) for (const item of ['a', 'b']) it.answer('mat.a', `enem-${item}`)
    expect(session.state.concepts['mat.a']!.sure[1]).toBeGreaterThan(config.teaching.slip)
    const { pace } = session.state
    session.answer('mat.a', 'enem-c', false, { unknown: true, misconception: 'm' })
    other.answer('mat.a', 'enem-c', false)
    expect(session.state.concepts['mat.a']).toMatchObject({ pending: 'lesson' })
    expect(other.state.concepts['mat.a']).toMatchObject({ pending: 'retry' })
    expect(session.state.concepts['mat.a']!.misconception).toBeUndefined()
    expect(Math.max(...Object.values(session.state.concepts['mat.a']!.causes))).toBeLessThan(config.causes.likely)
    expect(session.state.pace).toBe(pace)
    expect(session.next().kind).toBe('explanation')
  })
  test('works for something once mastered, before anything else', () => {
    const session = new Session([concept('mat.a', 'matematica', ['enem']), concept('mat.b', 'matematica', all), concept('his.a', 'historia', all)])
    session.master('mat.a', 'enem'); session.later(60)
    session.answer('mat.a', 'enem-a', false, { unknown: true })
    expect(session.next()).toMatchObject({ kind: 'explanation', concept: 'mat.a', level: 'enem' })
  })
  test('waits until tomorrow when the lesson does not fit today', () => {
    const session = new Session([concept('mat.a', 'matematica', ['enem']), concept('his.a', 'historia', all)])
    session.answer('his.a', 'enem-a', true); session.log({ type: 'session_paused', activeMs: 55 * minute })
    session.answer('mat.a', 'enem-a', false, { unknown: true })
    expect(session.plan()).not.toMatchObject({ activity: { kind: 'explanation' } })
    session.later(1)
    expect(session.next()).toMatchObject({ kind: 'explanation', concept: 'mat.a' })
  })
  test('looks for a missing prerequisite only after a lesson has failed', () => {
    const session = new Session([concept('mat.a', 'matematica', ['foundation', 'enem']), concept('mat.b', 'matematica', ['enem'], { prerequisites: [{ id: 'mat.a', level: 'enem' }] })])
    session.answer('mat.b', 'enem-a', false, { unknown: true })
    expect(session.do()).toMatchObject({ concept: 'mat.b', kind: 'explanation' })
    session.answer('mat.b', 'enem-b', false, { unknown: true })
    expect(session.next()).toMatchObject({ concept: 'mat.a', why: 'check-prerequisite', onBehalfOf: 'mat.b' })
  })
})

describe('a lesson opened by choice', () => {
  test('makes a right answer of the same day prove less, and one of the next day as much as ever', () => {
    const fresh = one(), read = one(), later = one()
    read.read('mat.a'); later.read('mat.a'); later.later(1)
    for (const session of [fresh, read, later]) session.answer('mat.a', 'enem-a')
    const proofs = (session: Session) => session.state.concepts['mat.a']!.successes.length
    expect([fresh, read, later].map(proofs)).toEqual([1, 0, 1])
    expect(read.state.concepts['mat.a']!.sure[1]).toBeLessThan(fresh.state.concepts['mat.a']!.sure[1]!)
  })
  test('makes the engine ask about something else first', () => {
    const session = new Session([concept('mat.a', 'matematica', ['enem']), concept('mat.b', 'matematica', ['enem'])]), first = session.next().concept
    session.read(first)
    expect(session.next().concept).not.toBe(first)
  })
  test('takes nothing from the time of the day, however long', () => {
    const session = one(), before = session.plan()
    session.read('mat.a', 300)
    expect(session.state.days).toEqual([])
    expect(session.plan()).toMatchObject({ activity: { concept: 'mat.a' } }); expect(before).toHaveProperty('activity')
  })
})

describe('explanations and examples by level', () => {
  const session = () => new Session([concept('mat.a', 'matematica', ['enem', 'fuvest'], {
    explanations: [{ id: 'first', kind: 'intuition' }, { id: 'hard', kind: 'precise', level: 'fuvest' }, { id: 'other', kind: 'alternative', minutes: 7 }],
    examples: [{ id: 'easy', level: 'enem' }, { id: 'deep', level: 'fuvest' }],
  })])
  test('text for a harder level waits for that level', () => {
    const it = session()
    for (let i = 0; i < 12; i++) { const plan = it.plan(); if ('end' in plan) { it.later(1); continue } if (plan.activity.level === 'enem') expect(['hard', 'deep']).not.toContain(plan.activity.part); it.do(false) }
  })
  test('an example of what is probably known is left out', () => {
    const it = session()
    it.master('mat.a', 'enem')
    for (const item of ['a', 'b']) it.answer('mat.a', `fuvest-${item}`, false)
    it.do()
    expect(it.next()).toMatchObject({ kind: 'example', part: 'deep', level: 'fuvest' })
  })
  test('a longer explanation needs more of the day', () => {
    const it = session(), known = () => it.state.concepts['mat.a']!
    it.answer('mat.a', 'enem-a', false); it.do(); it.answer('mat.a', 'enem-b', false)
    expect(known().pending).toBe('help')
    expect(it.next()).toMatchObject({ part: 'other' })
    it.log({ type: 'session_paused', activeMs: 46 * minute })
    expect(it.plan()).not.toMatchObject({ activity: { part: 'other' } })
  })
})

describe('spacing', () => {
  const pair = () => new Session([concept('mat.a', 'matematica', ['enem']), concept('mat.b', 'matematica', ['enem'])])
  test('after two right answers, another concept comes before more of the same', () => {
    const session = pair()
    for (const item of ['a', 'b']) session.answer('mat.a', `enem-${item}`)
    expect(session.next().concept).toBe('mat.b')
  })
  test('early practice is still better than ending the day early', () => {
    const session = new Session([concept('mat.a', 'matematica', ['enem'])])
    session.do(false); session.do(); session.do(); session.do(true)
    expect(session.state.concepts['mat.a']!.mastered).toBe(-1)
    expect(session.plan()).toHaveProperty('activity')
  })
  test('a prerequisite that is clearly known is not checked again', () => {
    const session = new Session([concept('mat.a', 'matematica', ['enem']), concept('mat.b', 'matematica', ['enem'], { prerequisites: [{ id: 'mat.a', level: 'enem' }] })])
    session.master('mat.a', 'enem')
    for (const item of ['a', 'b', 'c']) session.answer('mat.a', `enem-${item}`)
    expect(session.state.concepts['mat.a']!.sure[1]).toBeGreaterThan(config.teaching.doubtBelow)
    session.answer('mat.b', 'enem-a', false)
    session.answer('mat.b', 'enem-b', false)
    expect(session.next()).toMatchObject({ concept: 'mat.b', kind: 'explanation' })
  })
})

describe('progression', () => {
  test('advanced levels open while everything else is still unknown', () => {
    const session = new Session([concept('mat.a', 'matematica', all), ...['his.a', 'his.b', 'his.c'].map((id) => concept(id, 'historia', ['foundation', 'enem']))])
    for (let i = 0; i < 120; i++) { const plan = session.plan(); if ('end' in plan) session.later(1); else session.do(plan.activity.concept === 'mat.a') }
    expect(session.state.concepts['mat.a']!.mastered).toBe(4)
    expect(['his.a', 'his.b', 'his.c'].every((id) => (session.state.concepts[id]?.mastered ?? -1) < 1)).toBe(true)
  })
  test('a concept waits for its prerequisites', () => {
    const session = new Session([concept('mat.z', 'matematica', ['foundation', 'enem']), concept('mat.b', 'matematica', ['enem'], { prerequisites: [{ id: 'mat.z', level: 'enem' }] })])
    session.do(false)
    for (let i = 0; i < 6; i++) if ('end' in session.plan()) session.later(1); else expect(session.do(false).concept).toBe('mat.z')
  })
  test('a prerequisite that is not published yet does not block', () => {
    expect(new Session([concept('mat.b', 'matematica', ['enem'], { prerequisites: [{ id: 'mat.gone', level: 'enem' }] })]).next().concept).toBe('mat.b')
  })
  test('only content checked by somebody other than its author is published', () => {
    expect((['draft', 'machine_checked', 'cross_checked', 'human_reviewed'] as const).map((status) => isPublished({ status }))).toEqual([false, false, true, true])
  })
})

describe('time', () => {
  test('nothing starts that may not fit in the day', () => {
    const session = one()
    session.do(true, { minutes: 57.5 })
    expect(session.plan()).toEqual({ end: 'nothing-worth-it' })
    session.log({ type: 'session_paused', activeMs: 1.2 * minute })
    expect(session.plan()).toEqual({ end: 'daily-limit' })
    session.later(1)
    expect(session.plan()).toHaveProperty('activity')
  })
  test('settings may shorten the day but never extend it', () => {
    const session = one()
    session.log({ type: 'settings_changed', settings: { dailyMinutes: 600 } })
    expect(session.state.dailyMinutes).toBe(60)
    session.log({ type: 'settings_changed', settings: { dailyMinutes: 20 } })
    session.do(true, { minutes: 19 })
    expect(session.plan()).toEqual({ end: 'daily-limit' })
  })
  test('long essays are rare', () => {
    const essay = concept('red.a', 'redacao', ['enem'])
    essay.items = ['a', 'b', 'c'].map((letter) => ({ id: letter, family: letter, objective: 'o', level: 'enem', context: letter === 'b' ? 'unfamiliar' : 'familiar', minutes: 45, params: {}, let: {}, where: [], uses: [], type: 'essay', rubric: ['r'] }))
    const session = new Session([essay]), days: number[] = []
    for (let n = 0; n < 30; n++) { const plan = session.plan(); if ('activity' in plan) { if (plan.activity.item) days.push(n); session.do(false, { minutes: plan.activity.item ? 45 : 2 }) } session.later(1) }
    expect(days.length).toBeGreaterThan(1)
    days.slice(1).forEach((n, i) => { expect(n - days[i]!).toBeGreaterThanOrEqual(5) })
  })
})

describe('choice', () => {
  test('exam dates change what matters, and a past exam stops counting', () => {
    const graph = buildGraph([concept('mat.a', 'matematica', ['enem']), concept('his.a', 'historia', ['enem']), concept('fis.a', 'fisica', ['enem'])])
    const { state } = new Session([concept('mat.a', 'matematica', ['enem'])])
    const share = (now: number, date?: number) => {
      const values = valuesOf({ ...state, targets: { ...defaultTargets, ita: { ...defaultTargets.ita!, ...(date ? { date } : {}) } } }, graph, now, config)
      return values.get('fis.a')![1]!
    }
    const exam = start + 300 * day
    expect(share(start, exam)).toBeCloseTo(share(start), 9)
    expect(share(exam - day, exam)).toBeGreaterThan(share(start, exam))
    expect(share(exam + day, exam)).toBeLessThan(share(start, exam))
  })
  test('an area left alone for weeks is sampled', () => {
    const session = new Session([...Array.from({ length: 12 }, (_, i) => concept(`mat.${i}`, 'matematica', all)), concept('fil.a', 'filosofia', ['enem'], { relevance: { enem: { value: 0.01, basis: 'editorial' } } })])
    const visits: number[] = []
    for (let n = 0; n < 60; n++) { for (let i = 0; i < 6 && 'activity' in session.plan(); i++) if (session.do(true, { minutes: 5 }).concept === 'fil.a') visits.push(n); session.later(1) }
    expect(visits.length).toBeGreaterThan(1)
    expect(Math.max(visits[0]!, ...visits.slice(1).map((n, i) => n - visits[i]!))).toBeLessThanOrEqual(21)
  })
  test('scores do not depend on the time of day or on the order of the files', () => {
    const list = ['mat.a', 'mat.b', 'mat.c'].map((id) => concept(id, 'matematica', all)), session = new Session(list)
    expect(planNext(session.state, buildGraph([...list].reverse()), start)).toEqual(planNext(session.state, buildGraph(list), start + 2 * 3_600_000))
  })
})

test('every reason has a message in both languages', () => {
  for (const [catalog, locale] of [[enUS, 'en-US'], [ptBR, 'pt-BR']] as const) {
    const t = createTranslator<typeof enUS>(catalog, locale)
    const texts = [...reasons.map((why) => t(reasonMessage({ why }))), t(reasonMessage({ end: 'daily-limit' })), t(reasonMessage({ end: 'nothing-worth-it' }))]
    expect(new Set(texts).size).toBe(reasons.length + 2)
    for (const text of texts) expect(text).toMatch(/^\p{Lu}.{20,}\.$/u)
  }
})
