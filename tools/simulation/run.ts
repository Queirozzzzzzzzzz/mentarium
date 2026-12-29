/** Plays simulated days: the engine chooses, the student answers, and everything is written to a real event log. */
import type { Activity, StudyEvent } from '../../src/core/events.ts'
import { createRandom, pick, seedFor } from '../../src/core/random.ts'
import { day, minute } from '../../src/core/time.ts'
import { defaultTargets, type Targets } from '../../src/exams/targets.ts'
import { config as defaults, type Config } from '../../src/engine/config.ts'
import { planNext, valuesOf, type Plan } from '../../src/engine/plan.ts'
import { activeToday, apply, initialState, type State } from '../../src/engine/state.ts'
import { levels } from '../../src/knowledge/content.ts'
import type { Graph } from '../../src/knowledge/graph.ts'
import { Student, type Traits } from './student.ts'

export type Chooser = (state: State, graph: Graph, now: number, config: Config) => Plan
export interface Step { day: number; activity: Activity; minutes: number; correct?: boolean; /** Whether the student truly knew it before the activity. */ known: boolean }
export interface Claim { day: number; concept: string; level: number; /** Whether it was true at that moment. */ right: boolean }
export interface Run {
  events: StudyEvent[]; state: State; student: Student; steps: Step[]; claims: Claim[]
  dayMinutes: number[]; cut: number; end: number; gained: number; hours: number; ends: Record<string, number>
}

/** 2027-01-04, a Monday, at 19:00 in Brasília. */
export const firstDay = Date.UTC(2027, 0, 4, 22)
export interface Options { days?: number; seed?: number; config?: Config; targets?: Targets; choose?: Chooser }

export function simulate(traits: Traits, graph: Graph, { days = 180, seed = 1, config = defaults, targets = defaultTargets, choose = planNext }: Options = {}): Run {
  const student = new Student(traits, graph, firstDay, seed)
  const events: StudyEvent[] = [], steps: Step[] = [], claims: Claim[] = [], dayMinutes: number[] = [], ends: Record<string, number> = {}
  let state = initialState(config), cut = 0
  const values = valuesOf({ ...state, targets }, graph, firstDay, config), before = student.knowledge(values, firstDay)
  type NewEvent = StudyEvent extends infer E ? E extends StudyEvent ? Omit<E, 'id' | 'at' | 'schema'> : never : never
  const log = (at: number, event: NewEvent) => { const full = { id: String(events.length), at, schema: 1, ...event } as StudyEvent; events.push(full); state = apply(state, full, graph, config) }
  log(firstDay, { type: 'settings_changed', settings: { targets } })

  for (let n = 0; n < days; n++) {
    dayMinutes.push(0)
    if (traits.attends && !traits.attends(n)) continue
    let now = firstDay + n * day
    log(now, { type: 'session_started', session: String(n), utcOffsetMinutes: -180, engine: config.version, content: 'x' })
    for (;;) {
      const plan = choose(state, graph, now, config)
      if ('end' in plan) { ends[plan.end] = (ends[plan.end] ?? 0) + 1; break }
      const { activity } = plan, node = graph.get(activity.concept)!, level = levels.indexOf(activity.level as (typeof levels)[number])
      const item = node.concept.items.find(({ id }) => id === activity.item)
      const known = student.isSufficient(activity.concept, level, now)
      log(now, { type: 'activity_presented', activity })
      const left = config.time.dailyMinutes * minute - activeToday(state, now, config)
      const result = item ? student.answer(activity.concept, item, now) : undefined
      const ms = result ? result.ms : student.study(activity.concept, now, activity.kind === 'example' ? 'example' : 'explanation', level, activity.part ?? '')
      if (ms > left) { // The app stops at the limit, whatever is open.
        log(now + left, { type: 'session_paused', activeMs: left }); dayMinutes[n]! += left / minute; cut++
        break
      }
      now += ms
      dayMinutes[n]! += ms / minute
      const before = state.concepts
      if (result) {
        if (result.hint) log(now - ms / 2, { type: 'hint_used', activeMs: 0 })
        log(now, { type: 'answer_submitted', given: 0, correct: result.correct, ...(result.misconception && node.concept.misconceptions[0] ? { misconception: node.concept.misconceptions[0].id } : {}), ...(item!.type === 'open' || item!.type === 'essay' ? { self: true } : {}), activeMs: ms })
      } else log(now, { type: 'explanation_viewed', activeMs: ms })
      steps.push({ day: n, activity, minutes: ms / minute, known, ...(result ? { correct: result.correct } : {}) })
      for (const id of [activity.concept, ...node.prerequisites.map((needed) => needed.id)]) if (state.concepts[id] && state.concepts[id] !== before[id]) for (const reached of graph.get(id)!.levels) {
        if (reached <= state.concepts[id]!.mastered && reached > (before[id]?.mastered ?? -1)) claims.push({ day: n, concept: id, level: reached, right: student.isSufficient(id, reached, now) })
      }
    }
    log(now, { type: 'session_completed', activeMs: 0 })
  }
  const end = firstDay + days * day, hours = dayMinutes.reduce((sum, minutes) => sum + minutes, 0) / 60
  return { events, state, student, steps, claims, dayMinutes, cut, end, gained: student.knowledge(values, end) - before, hours, ends }
}

const none = { exam: 0, retention: 0, information: 0, depth: 0, minutes: 1, fit: 1 }
/** The usual course: every concept in order, one area a day, the same lesson for everyone. */
export const fixedSchedule = (): Chooser => {
  const position = new Map<string, number>()
  return (state, graph, now, config) => {
    if (activeToday(state, now, config) > 52 * minute) return { end: 'daily-limit' }
    const areas = [...new Set([...graph.values()].map(({ concept }) => concept.area))], area = areas[Math.floor((now - firstDay) / day) % areas.length]!
    const lessons = [...graph.values()].filter(({ concept }) => concept.area === area).flatMap((node) => {
      const basic = node.concept.items.filter(({ level, minutes }) => (level === 'foundation' || level === 'enem') && minutes < 20)
      return [{ node, part: 'intuition' }, { node, part: node.concept.examples[0]!.id }, ...basic.map((item) => ({ node, item }))]
    })
    const at = position.get(area) ?? 0, lesson = lessons[at % lessons.length]!
    position.set(area, at + 1)
    return { score: 0, activity: { concept: lesson.node.concept.id, why: 'practise', terms: none, ...('item' in lesson ? { kind: 'exercise', level: lesson.item.level, item: lesson.item.id, seed: at } : { kind: lesson.part === 'intuition' ? 'explanation' : 'example', level: 'enem', part: lesson.part }) } }
  }
}
export const randomChoice = (seed = 1): Chooser => {
  const random = createRandom(seedFor('baseline', seed))
  return (state, graph, now, config) => {
    if (activeToday(state, now, config) > 52 * minute) return { end: 'daily-limit' }
    const node = pick([...graph.values()], random), item = pick(node.concept.items.filter(({ minutes }) => minutes < 20), random)
    return { score: 0, activity: random() < 0.25 ? { kind: 'explanation', concept: node.concept.id, level: item.level, part: 'intuition', why: 'explain', terms: none } : { kind: 'exercise', concept: node.concept.id, level: item.level, item: item.id, seed: 1, why: 'practise', terms: none } }
  }
}

const share = (part: number, whole: number) => (whole === 0 ? 0 : part / whole)
export function measure(run: Run, graph: Graph) {
  const minutes = (test: (step: Step) => boolean) => run.steps.filter(test).reduce((sum, step) => sum + step.minutes, 0)
  const total = minutes(() => true)
  const review = (step: Step) => step.activity.kind === 'review'
  // Two questions are the least that can show that something is known. Any more, and any lesson, is waste.
  const asked = new Map<string, number>(), needed = new Set<Step>()
  for (const step of run.steps) if (step.known && !review(step) && step.activity.item) {
    const key = `${step.activity.concept}/${step.activity.level}`, count = asked.get(key) ?? 0
    asked.set(key, count + 1)
    if (count < 2) needed.add(step)
  }
  const mastered = Object.entries(run.state.concepts).flatMap(([id, { mastered: top }]) => graph.get(id)!.levels.filter((level) => level <= top).map((level) => ({ id, level })))
  const known = [...graph].flatMap(([id, node]) => node.levels.map((level) => ({ id, level }))).filter(({ id, level }) => run.student.isSufficient(id, level, run.end))
  const held = (after: number) => share(mastered.filter(({ id, level }) => run.student.isSufficient(id, level, run.end + after * day)).length, mastered.length)
  return {
    /** Claims of mastery that were not true when they were made. */
    falseMastery: share(run.claims.filter(({ right }) => !right).length, run.claims.length),
    /** Mastery shown at the end that is not true. Reviews and harder questions correct many earlier claims. */
    falseAtEnd: 1 - held(0),
    /** True knowledge that the engine had not confirmed by the end. */
    missed: 1 - share(known.filter(({ id, level }) => (run.state.concepts[id]?.mastered ?? -1) >= level).length, known.length),
    /** Time on what the student already knew: beyond the needed questions, and in those questions. */
    wasted: share(minutes((step) => !review(step) && step.known && !needed.has(step)), total),
    /** The part of that waste spent on lessons. */
    lessonsWasted: share(minutes((step) => step.known && !step.activity.item), total),
    checking: share(minutes((step) => needed.has(step)), total),
    reviews: share(minutes(review), total),
    perHour: share(run.gained, run.hours), hours: run.hours, mastered: mastered.length, after30: held(30), after90: held(90), longest: Math.max(...run.dayMinutes), cut: run.cut,
  }
}
