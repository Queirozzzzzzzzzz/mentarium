import { describe, expect, test } from 'vitest'
import { inOrder, isStudyEvent, type StudyEvent } from '../../../src/core/events.ts'
import { day, minute } from '../../../src/core/time.ts'
import { planNext } from '../../../src/engine/plan.ts'
import { replay } from '../../../src/engine/state.ts'
import { buildGraph, type ConceptLogic } from '../../../src/knowledge/graph.ts'
import { Study, type Surroundings } from '../../../src/study/study.ts'
import { all, concept, start } from '../engine/fixture.ts'

const concepts = ['a', 'b', 'c', 'd', 'e', 'f'].map((id, i) => concept(id, i % 2 ? 'fisica' : 'matematica', all, i > 2 ? { prerequisites: [{ id: 'a', level: 'foundation' }] } : {}))

interface Device { now: number; kept: StudyEvent[]; failing: boolean; study: Study; around: Surroundings; reopen: (snapshot?: unknown) => Study; step: (correct?: boolean, minutes?: number) => ReturnType<Study['next']> }

/** A device with its own clock, whose saved log survives while the app does not. */
function app(list: ConceptLogic[] = concepts, device = 'd'): Device {
  const kept: StudyEvent[] = []
  const it: Device = {
    now: start, kept, failing: false, study: undefined as unknown as Study,
    around: { graph: buildGraph(list), content: '1', device, now: () => it.now, utcOffset: () => -180, save: async (events) => { if (it.failing) throw new Error('full'); kept.push(...JSON.parse(JSON.stringify(events)) as StudyEvent[]) } },
    /** Closes the app and opens it again, with nothing but what was saved. */
    reopen(snapshot?: unknown) { it.study = new Study(kept, it.around, snapshot); return it.study },
    /** One activity, from first look to the next one. */
    async step(correct = true, minutes = 2) {
      const { view } = it.study
      if (view.stage === 'closed') throw new Error('The session is closed')
      it.now += minutes * minute
      if (view.stage === 'activity' && view.activity.item) await it.study.answer(view.id, 0, { correct }, minutes * minute)
      return it.study.next(view.id, view.stage === 'activity' && view.activity.item ? 0 : minutes * minute)
    },
  }
  it.reopen()
  return it
}
const idOf = (study: Study) => study.view.stage === 'closed' ? '' : study.view.id

describe('a session', () => {
  test('goes from start to a summary without any decision', async () => {
    const it = app()
    expect(it.study.view).toEqual({ stage: 'closed' })
    await it.study.start(false)
    let end, steps = 0
    while (!end && steps++ < 100) end = await it.step(steps % 4 !== 0)
    expect(end).toBeDefined()
    expect(it.study.view.stage).toBe('closed')
    expect(it.study.summary.questions).toBeGreaterThan(3)
    expect(it.study.summary.minutes).toBeCloseTo(it.study.today / minute)
    expect(it.kept.every(isStudyEvent)).toBe(true)
  })

  test('is the same after a restart at any point', async () => {
    const it = app()
    await it.study.start(false)
    for (let i = 0; i < 12 && it.study.view.stage !== 'closed'; i++) {
      const { view, state } = it.study, { snapshot } = it.study
      expect(it.reopen().view).toEqual(view)
      expect(it.study.state).toEqual(state)
      expect(it.reopen(snapshot).state).toEqual(state)
      if (view.stage === 'activity' && view.activity.item) {
        await it.study.answer(view.id, 0, { correct: i % 3 > 0 }, minute)
        expect(it.reopen().view).toMatchObject({ stage: 'feedback', id: view.id, answer: { given: 0, correct: i % 3 > 0 } })
      }
      await it.study.next(view.id, minute)
    }
    expect(it.study.state).toEqual(replay(it.kept, it.around.graph))
  })

  test('a snapshot from other content or another log is ignored', async () => {
    const it = app()
    await it.study.start(false); await it.step()
    const good = it.study.snapshot!, { state } = it.study, wrong = { ...good.state, concepts: {} }
    for (const change of [{ content: '2' }, { engine: '0' }, { last: 'd.99' }, { count: 999 }]) expect(it.reopen({ ...good, state: wrong, ...change }).state).toEqual(state)
    for (const junk of [null, 5, {}, []]) expect(it.reopen(junk).state).toEqual(state)
  })

  test('two quick taps count once', async () => {
    const it = app()
    await it.study.start(false)
    const id = idOf(it.study)
    await Promise.all([it.study.answer(id, 1, { correct: true }, minute), it.study.answer(id, 2, { correct: false }, minute)])
    await Promise.all([it.study.next(id, 0), it.study.next(id, 0)])
    expect(it.kept.map(({ type }) => type)).toEqual(['session_started', 'activity_presented', 'answer_submitted', 'session_paused', 'activity_presented'])
  })

  test('"I don\u2019t know yet" goes straight to the lesson, which counts in the time of the day', async () => {
    const it = app()
    await it.study.start(false)
    const { view } = it.study
    if (view.stage !== 'activity') throw new Error('No question')
    await Promise.all([it.study.unknown(view.id, minute), it.study.unknown(view.id, minute)])
    expect(it.kept.map(({ type, schema }) => [type, schema])).toEqual([['session_started', 1], ['activity_presented', 1], ['answer_submitted', 2], ['activity_presented', 1]])
    expect(it.study.view).toMatchObject({ stage: 'activity', activity: { kind: 'explanation', concept: view.activity.concept } })
    expect(it.reopen().view).toMatchObject({ stage: 'activity', activity: { kind: 'explanation' } })
    await it.study.next(idOf(it.study), 5 * minute)
    expect(it.study.today).toBe(6 * minute)
    expect(it.kept.every(isStudyEvent)).toBe(true)
  })
  test('"I don\u2019t know yet" shows the solution when no lesson can follow', async () => {
    const it = app()
    await it.study.start(false)
    await it.study.unknown(idOf(it.study), 59 * minute)
    expect(it.study.view).toMatchObject({ stage: 'feedback', answer: { given: null, correct: false } })
    expect(await it.study.next(idOf(it.study), 0)).toBe('daily-limit')
  })
  test('a lesson opened by choice changes neither the session nor its time', async () => {
    const it = app()
    await it.study.read('a', 200 * minute)
    expect(it.study.isOpen).toBe(false)
    await it.study.start(false); await it.step()
    const { view, today, remaining, summary } = it.study
    await it.study.read('b', 90 * minute)
    expect([it.study.view, it.study.today, it.study.remaining, it.study.summary]).toEqual([view, today, remaining, summary])
    expect(it.reopen().view).toEqual(view)
    await it.study.stop(0); await it.study.read('c', minute)
    expect(it.study.view).toEqual({ stage: 'closed' })
    expect(it.study.today).toBe(today)
    expect(it.kept.filter(({ type }) => type === 'lesson_read').every((event) => event.schema === 2 && isStudyEvent(event) && !('activeMs' in event))).toBe(true)
    expect(isStudyEvent({ ...it.kept[0], schema: 1 })).toBe(false)
  })

  test('nothing changes when saving fails, and it can be tried again', async () => {
    const it = app()
    await it.study.start(false)
    const id = idOf(it.study), { state } = it.study
    it.failing = true
    await expect(it.study.answer(id, 1, { correct: true }, minute)).rejects.toThrow('full')
    expect(it.study.view.stage).toBe('activity')
    expect(it.study.state).toBe(state)
    it.failing = false
    await it.study.answer(id, 1, { correct: true }, minute)
    expect(it.study.view.stage).toBe('feedback')
  })

  test('never counts more than 60 minutes a day, whatever is reported', async () => {
    const it = app()
    await it.study.start(false)
    for (let i = 0; i < 40 && it.study.view.stage !== 'closed'; i++) { await it.study.pause(17 * minute); await it.step(false, 25) }
    expect(it.study.today).toBe(60 * minute)
    expect(it.study.remaining).toBe(0)
    expect(await it.study.start(true)).toBe('daily-limit')
    expect(it.study.view.stage).toBe('closed')
    it.now += day
    expect(it.study.remaining).toBe(60 * minute)
  })

  test('an unfinished question comes back the next day when it was being answered', async () => {
    const it = app()
    await it.study.start(false)
    const { view } = it.study
    await it.study.pause(3 * minute)
    it.now += day
    expect(it.reopen().isOpen).toBe(false)
    await it.study.start(true)
    expect(it.study.view).toMatchObject({ stage: 'activity', activity: (view as { activity: object }).activity })
    expect(idOf(it.study)).not.toBe(idOf({ view } as Study))
    expect(it.study.isOpen).toBe(true)
    expect(it.kept.filter(({ type }) => type === 'session_completed')).toHaveLength(1)
  })

  test('a question that no longer exists is not asked again', async () => {
    const it = app()
    await it.study.start(false)
    const { view } = it.study
    it.now += day
    it.around = { ...it.around, graph: buildGraph(concepts.filter(({ id }) => id !== (view as { activity: { concept: string } }).activity.concept).map((other) => ({ ...other, prerequisites: [] }))), content: '2' }
    it.reopen()
    await it.study.start(true)
    expect(it.study.view).toMatchObject({ stage: 'activity' })
    expect((it.study.view as { activity: { concept: string } }).activity.concept).not.toBe((view as { activity: { concept: string } }).activity.concept)
  })

  test('a clock that was set back does not reorder the log', async () => {
    const it = app()
    await it.study.start(false); await it.step()
    it.now -= 5 * day
    await it.step(); await it.step()
    expect(inOrder(it.kept)).toEqual(it.kept)
  })

  test('peeking changes nothing and tells what start will show', async () => {
    const it = app()
    const plan = it.study.peek()
    expect(it.kept).toEqual([])
    expect(plan).toEqual(planNext({ ...it.study.state, utcOffsetMinutes: -180 }, it.around.graph, it.now))
    await it.study.start(false)
    expect(it.study.view).toMatchObject({ activity: (plan as { activity: object }).activity })
  })
})

describe('merging the logs of two devices', () => {
  const both = async () => {
    const one = app(concepts, 'phone'), two = app(concepts, 'web')
    two.now += 5 * minute // Both sessions overlap.
    for (const it of [one, two]) { await it.study.start(false); for (let i = 0; i < 6; i++) await it.step(i % 2 === 0) }
    return [one.kept, two.kept] as const
  }
  test('gives one order, whichever arrives first', async () => {
    const [one, two] = await both()
    expect(inOrder([...one, ...two])).toEqual(inOrder([...two].reverse().concat(one)))
  })
  test('never separates an answer from its question', async () => {
    const [one, two] = await both(), merged = inOrder([...one, ...two])
    for (const [i, event] of merged.entries()) if (event.type === 'answer_submitted') expect(merged[i - 1]!.type).toBe('activity_presented')
    const graph = buildGraph(concepts)
    expect(Object.keys(replay(merged, graph).concepts).length).toBeGreaterThanOrEqual(Object.keys(replay(one, graph).concepts).length)
  })
  test('still allows only 60 minutes a day', async () => {
    const [one, two] = await both(), it = app()
    it.kept.push(...one, ...two)
    it.now += 30 * minute
    it.reopen()
    expect(it.study.today).toBeGreaterThan(20 * minute)
    await it.study.start(false)
    for (let i = 0; i < 40 && it.study.view.stage !== 'closed'; i++) await it.step(true, 10)
    expect(it.study.today).toBeLessThanOrEqual(60 * minute)
  })
})
