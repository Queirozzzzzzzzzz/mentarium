import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Content } from '../../../src/app/content.ts'
import { Student, type StudentParts } from '../../../src/app/student.ts'
import type { StudyEvent } from '../../../src/core/events.ts'
import { day, minute } from '../../../src/core/time.ts'
import { buildGraph } from '../../../src/knowledge/graph.ts'
import { createMemoryLibrary } from '../../../src/persistence/memory.ts'
import type { ProfileStore } from '../../../src/persistence/store.ts'
import { all, concept, start } from '../engine/fixture.ts'

const concepts = ['a', 'b', 'c'].map((id) => concept(id, 'matematica', all))
const content: Content = { index: { format: '1.0', version: '1', concepts, titles: {} }, graph: buildGraph(concepts), lesson: () => Promise.reject(new Error('no text here')) }
let store: ProfileStore<StudyEvent>, failing = false
const parts = (): StudentParts => ({
  profile: { id: 'p-1', name: 'Ana', device: 'd', createdAt: 0, usedAt: 0, events: 0 }, content, now: Date.now, utcOffset: () => -180, rested: async () => {},
  store: { ...store, merge: async (data) => { if (failing) throw new Error('full'); await store.merge(data) } },
})
const open = () => Student.open(parts())
/** Time passes while the student looks at the screen. */
const pass = async (student: Student, ms: number, touching = true) => { for (let i = 0; i < ms; i += 5000) { await vi.advanceTimersByTimeAsync(5000); if (touching) student.touch(); student.tick() } }

beforeEach(async () => { vi.useFakeTimers({ now: start }); failing = false; store = await createMemoryLibrary<StudyEvent>().open('p-1'); vi.spyOn(console, 'warn').mockImplementation(() => {}) })
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks() })

test('a sudden stop loses at most the last moments of typing', async () => {
  const student = await open()
  await student.begin()
  await pass(student, 30_000)
  student.write({ text: '16' })
  await vi.advanceTimersByTimeAsync(1000)
  student.write({ text: '162' })
  await vi.advanceTimersByTimeAsync(100)
  // Nothing is told to the app: the process is gone.
  const again = await open()
  expect(again.unfinished).toBe(true)
  await again.begin()
  expect(again.view).toEqual(student.view)
  expect(again.input.text).toBe('16')
  expect(again.today).toBeGreaterThanOrEqual(30_000)
})

test('a lesson opened by choice is timed apart, only while it is looked at', async () => {
  const student = await open(), read = () => student.study.events.flatMap((event) => (event.type === 'lesson_read' ? [[event.concept, event.readMs]] : []))
  // A glance.
  student.openLesson('a'); await pass(student, 5000); await student.closeLesson()
  expect(read()).toEqual([])
  student.openLesson('a'); await pass(student, 4 * minute)
  student.hide(); await vi.advanceTimersByTimeAsync(20 * minute); student.show()
  await pass(student, minute); await student.closeLesson()
  expect(read()).toEqual([['a', 4 * minute], ['a', minute]])
  // Left open on the table: patience ends.
  student.openLesson('b'); await pass(student, 120 * minute, false); await student.closeLesson()
  expect(read().at(-1)![1]).toBeLessThan(20 * minute)
  expect(student.today).toBe(0)
  expect(student.unfinished).toBe(false)
  await student.begin()
  expect(student.view.stage).toBe('activity')
})

test('after the time of the day is over, a lesson still opens', async () => {
  const student = await open()
  await student.begin(); await pass(student, 61 * minute)
  expect(student.ended).toBe('daily-limit')
  const { today } = student
  await student.leave()
  student.openLesson('a'); await pass(student, 30 * minute); await student.closeLesson()
  expect(student.study.events.at(-1)).toMatchObject({ type: 'lesson_read', readMs: 30 * minute })
  expect(student.today).toBe(today)
})

test('a lesson that could not be noted keeps its time for another try', async () => {
  const student = await open()
  student.openLesson('a'); await pass(student, minute)
  failing = true; student.hide(); await vi.advanceTimersByTimeAsync(0)
  expect(student.unsaved).toBe(true)
  failing = false; student.show(); await pass(student, minute); await student.closeLesson()
  expect(student.study.events.at(-1)).toMatchObject({ readMs: 2 * minute })
})

test('with the world on or off, the plans are the same', async () => {
  const run = async (world: boolean) => {
    vi.setSystemTime(start)
    const store = await createMemoryLibrary<StudyEvent>().open('p-1'), student = await Student.open({ ...parts(), store })
    await student.setPreferences({ ...student.preferences, world })
    for (let n = 0; n < 5; n++) {
      await student.begin()
      for (let i = 0; student.view.stage !== 'closed'; i++) {
        await vi.advanceTimersByTimeAsync(90_000)
        if (student.view.stage === 'activity' && student.view.activity.item) await student.answer(i, { correct: i % 4 > 0 })
        await student.next()
        if (world) expect(student.growth.xp).toBeGreaterThanOrEqual(0)
      }
      vi.setSystemTime(start + (n + 1) * day)
    }
    return { events: student.study.events, kept: Object.keys((await store.readAll()).settings).filter((key) => key.startsWith('achievement:')) }
  }
  const on = await run(true), off = await run(false)
  expect(on.events.length).toBeGreaterThan(50)
  expect(off.events).toEqual(on.events)
  expect(on.kept.length).toBeGreaterThan(0)
  expect(off.kept).toEqual([])
})

test('after an answer, a restart shows its feedback again', async () => {
  const student = await open()
  await student.begin()
  await student.answer(5, { correct: true })
  const again = await open()
  await again.begin()
  expect(again.view).toMatchObject({ stage: 'feedback', answer: { given: 5, correct: true } })
})

test('the day ends at 60 minutes, even inside a question, which waits for tomorrow with what was typed', async () => {
  const student = await open()
  await student.begin()
  student.write({ text: '7' })
  const { view } = student
  await pass(student, 59 * minute)
  expect(student.view).toEqual(view)
  await pass(student, 2 * minute)
  expect(student.view.stage).toBe('closed')
  expect(student.ended).toBe('daily-limit')
  expect(student.study.today).toBe(60 * minute)
  expect(student.study.peek()).toEqual({ end: 'daily-limit' })
  vi.setSystemTime(start + day)
  const again = await open()
  expect(again.unfinished).toBe(true)
  await again.begin()
  expect(again.view).toMatchObject({ stage: 'activity', activity: (view as { activity: object }).activity })
  expect(again.input.text).toBe('7')
})

test('a phone left on the table stops counting', async () => {
  const student = await open()
  await student.begin()
  await pass(student, 30 * minute, false)
  expect(student.today).toBeLessThanOrEqual(5 * minute)
})

test('time in the background does not count, and is not lost', async () => {
  const student = await open()
  await student.begin()
  await pass(student, minute)
  student.hide()
  await vi.advanceTimersByTimeAsync(20 * minute)
  expect(student.study.today).toBe(minute)
  student.show()
  await pass(student, minute)
  await student.answer(1, { correct: true })
  expect(student.study.today).toBe(2 * minute)
})

test('time spent before a crash is counted once', async () => {
  const student = await open()
  await student.begin()
  await pass(student, 2 * minute)
  const again = await open()
  await again.begin()
  expect(again.today).toBeGreaterThan(1.5 * minute)
  await again.answer(1, { correct: true })
  const spent = again.study.today
  const last = await open()
  await last.begin()
  expect(last.today).toBe(spent)
})

test('when saving fails, the student stays where they are and can try again', async () => {
  const student = await open()
  await student.begin()
  const { view } = student
  await pass(student, minute)
  failing = true
  await student.answer(1, { correct: true })
  expect(student.unsaved).toBe(true)
  expect(student.view).toEqual(view)
  failing = false
  await student.answer(1, { correct: true })
  expect(student.unsaved).toBe(false)
  expect(student.view.stage).toBe('feedback')
  expect(student.study.today).toBe(minute)
})

test('leaving and coming back keeps everything', async () => {
  const student = await open()
  await student.begin()
  student.write({ text: '3', steps: ['1', ''] })
  const { view } = student
  await student.leave()
  expect(student.unfinished).toBe(true)
  await student.begin()
  expect(student.view).toEqual(view)
  expect(student.input).toMatchObject({ text: '3', steps: ['1', ''] })
})

test('nothing is written after the profile is closed', async () => {
  const student = await open()
  await student.begin()
  student.write({ text: '3' })
  student.abandon()
  await vi.advanceTimersByTimeAsync(1000)
  await student.answer(1, { correct: true })
  const { events, drafts } = await store.readAll()
  expect(events.map(({ type }) => type)).toEqual(['session_started', 'activity_presented'])
  expect(drafts).toEqual({})
})
