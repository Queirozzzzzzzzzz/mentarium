/** A few small concepts, and a student whose answers the test decides. */
import type { Activity, StudyEvent } from '../../../src/core/events.ts'
import { day, minute } from '../../../src/core/time.ts'
import { defaultTargets, type Targets } from '../../../src/exams/targets.ts'
import { config } from '../../../src/engine/config.ts'
import { planNext, type Plan } from '../../../src/engine/plan.ts'
import { apply, initialState, type State } from '../../../src/engine/state.ts'
import { levels, type Area, type Item, type Level } from '../../../src/knowledge/content.ts'
import { buildGraph, type ConceptLogic, type Graph } from '../../../src/knowledge/graph.ts'

type NewEvent = StudyEvent extends infer E ? E extends StudyEvent ? Omit<E, 'id' | 'at' | 'schema'> : never : never

/** Three numeric questions per level. The second one is in an unfamiliar context. */
export function concept(id: string, area: Area, reach: Level[], more: Partial<ConceptLogic> = {}): ConceptLogic {
  const items = reach.flatMap((level) => ['a', 'b', 'c'].map((letter, i): Item => ({
    id: `${level}-${letter}`, family: `${level}-${letter}`, objective: 'o', level, context: i === 1 ? 'unfamiliar' : 'familiar', minutes: 2, uses: [], where: [], let: {},
    params: { x: { from: 1, to: 50, step: 1, format: 'number' } }, type: 'numeric', answer: 'x', decimals: 0, rounded: false, bounds: [0, 50], wrong: [],
  })))
  return {
    id, area, minutes: 8, items, prerequisites: [], relevance: { enem: { value: 1, basis: 'editorial' }, fuvest: { value: 1, basis: 'editorial' }, ita: { value: 1, basis: 'editorial' } },
    explanations: [{ id: 'first', kind: 'intuition' }, { id: 'second', kind: 'precise' }, { id: 'third', kind: 'alternative' }], examples: [{ id: 'example', level: reach[0]! }], misconceptions: [{ id: 'm', repair: 'second' }], ...more,
  }
}
export const all: Level[] = [...levels]

/** 2027-01-04 at 19:00 in Brasília. */
export const start = Date.UTC(2027, 0, 4, 22)

export class Session {
  events: StudyEvent[] = []
  state: State = initialState()
  now = start
  readonly graph: Graph
  constructor(concepts: ConceptLogic[], targets: Targets = defaultTargets) {
    this.graph = buildGraph(concepts)
    this.log({ type: 'settings_changed', settings: { targets } })
    this.open()
  }
  log(event: NewEvent) {
    const full = { id: String(this.events.length), at: this.now, schema: 1, ...event } as StudyEvent
    this.events.push(full)
    this.state = apply(this.state, full, this.graph)
  }
  open() { this.log({ type: 'session_started', session: String(this.events.length), utcOffsetMinutes: -180, engine: config.version, content: 'x' }) }
  /** Moves to the same time on a later day. */
  later(days: number) { this.now = start + (Math.floor((this.now - start) / day) + days) * day; this.open() }
  plan(): Plan { return planNext(this.state, this.graph, this.now) }
  next(): Activity { const plan = this.plan(); if ('end' in plan) throw new Error(`The session ended: ${plan.end}`); return plan.activity }
  /** Does one activity. Questions are answered as told. */
  do(correct = true, { activity = this.next(), minutes = 2, hint = false, misconception = '', unknown = false } = {}): Activity {
    this.log({ type: 'activity_presented', activity })
    if (hint) this.log({ type: 'hint_used', activeMs: 0 })
    this.now += minutes * minute
    this.log(activity.item ? { type: 'answer_submitted', given: unknown ? null : 0, correct: correct && !unknown, ...(misconception && !unknown ? { misconception } : {}), activeMs: minutes * minute } : { type: 'explanation_viewed', activeMs: minutes * minute })
    return activity
  }
  /** Opens the lesson of a concept by choice. */
  read(concept: string, minutes = 5) { this.now += minutes * minute; this.log({ type: 'lesson_read', concept, readMs: minutes * minute, utcOffsetMinutes: -180 }) }
  /** Answers one given question, whatever the plan is. */
  answer(id: string, item: string, correct = true, more: { hint?: boolean; misconception?: string; unknown?: boolean } = {}) {
    const level = this.graph.get(id)!.concept.items.find((other) => other.id === item)!.level
    return this.do(correct, { ...more, activity: { kind: 'exercise', concept: id, level, item, seed: 1, why: 'practise', terms: { exam: 0, retention: 0, information: 0, depth: 0, minutes: 2, fit: 1 } } })
  }
  /** Right answers, over some days, until this level is mastered. */
  master(id: string, level: Level) {
    for (let i = 0; (this.state.concepts[id]?.mastered ?? -1) < levels.indexOf(level); i++) {
      if (i > 30) throw new Error(`${id} was never mastered`)
      this.answer(id, `${level}-${'abc'[i % 3]!}`)
      if (i % 3 === 2) this.later(1)
    }
  }
}
