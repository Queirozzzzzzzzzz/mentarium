/**
 * One student's studying: the log, what it means, and what comes next. Knows nothing about screens or storage.
 * Every event is saved before anything changes, so what the student sees is never ahead of what is kept.
 */
import { eventId, inOrder, originOf, schemaOf, type Activity, type StudyEvent } from '../core/events.ts'
import { minute, studyDay } from '../core/time.ts'
import { config } from '../engine/config.ts'
import { planNext, type Plan } from '../engine/plan.ts'
import { activeToday, apply, replay, type State } from '../engine/state.ts'
import type { Graph } from '../knowledge/graph.ts'

type NewEvent = StudyEvent extends infer E ? E extends StudyEvent ? Omit<E, 'id' | 'at' | 'schema'> : never : never
export type Answer = Extract<StudyEvent, { type: 'answer_submitted' }>
export type EndReason = Extract<Plan, { end: string }>['end']

export type View =
  | { stage: 'closed' }
  /** `id` is the event that presented the activity. Drafts belong to it. */
  | { stage: 'activity'; id: string; activity: Activity; hinted: boolean }
  | { stage: 'feedback'; id: string; activity: Activity; answer: Answer }

/** A saved state, valid for the first `count` events of the log while the last of them is `last`. */
export interface Snapshot { engine: string; content: string; count: number; last: string; state: State }
const isSnapshot = (value: unknown): value is Snapshot => typeof value === 'object' && value !== null && 'state' in value && 'last' in value

export interface Surroundings {
  graph: Graph
  /** Version of the content behind the graph. */
  content: string
  device: string
  now: () => number
  /** Minutes to add to UTC, at that time. */
  utcOffset: (at: number) => number
  save: (events: StudyEvent[]) => Promise<void>
}

/** Where the log stops: what the student was doing. */
function viewOf(events: readonly StudyEvent[]): View | 'between' {
  let answer: Answer | undefined, hinted = false
  for (let i = events.length - 1; i >= 0; i--) {
    const event = events[i]!
    switch (event.type) {
      case 'activity_presented': return answer ? { stage: 'feedback', id: event.id, activity: event.activity, answer } : { stage: 'activity', id: event.id, activity: event.activity, hinted }
      case 'answer_submitted': answer = event; break
      case 'hint_used': hinted = true; break
      case 'explanation_viewed': case 'session_started': return 'between'
      case 'session_completed': return { stage: 'closed' }
    }
  }
  return { stage: 'closed' }
}

export class Study {
  events: StudyEvent[]
  state: State
  private number: number
  private around: Surroundings
  /** The state when the latest session started, for its summary. */
  private before: State
  /** Operations wait for each other. */
  private queue: Promise<unknown> = Promise.resolve()

  constructor(events: readonly StudyEvent[], around: Surroundings, snapshot?: unknown) {
    this.around = around
    this.events = inOrder(events)
    this.number = this.events.reduce((most, { id }) => { const { device, number } = originOf(id); return device === around.device ? Math.max(most, number) : most }, 0)
    const usable = isSnapshot(snapshot) && snapshot.engine === config.version && snapshot.content === around.content && this.events[snapshot.count - 1]?.id === snapshot.last
    const from = this.sessionStart
    const base = usable && snapshot.count <= from ? snapshot : { count: 0, state: undefined }
    this.before = replay(this.events.slice(base.count, from), around.graph, config, base.state)
    this.state = usable && snapshot.count > from ? replay(this.events.slice(snapshot.count), around.graph, config, snapshot.state) : replay(this.events.slice(from), around.graph, config, this.before)
  }

  private get sessionStart(): number { return Math.max(0, this.events.findLastIndex(({ type }) => type === 'session_started')) }
  get snapshot(): Snapshot | undefined {
    const last = this.events.at(-1)
    return last && { engine: config.version, content: this.around.content, count: this.events.length, last: last.id, state: this.state }
  }
  get view(): View { const view = viewOf(this.events); return view === 'between' ? { stage: 'closed' } : view }
  /** Whether a session is open and belongs to today. */
  get isOpen(): boolean {
    const started = this.events.findLast(({ type }) => type === 'session_started' || type === 'session_completed')
    return started?.type === 'session_started' && this.dayOf(started.at) === this.dayOf(this.around.now())
  }
  get remaining(): number { return Math.max(0, Math.min(this.state.dailyMinutes, config.time.dailyMinutes) * minute - this.today) }
  /** Active time today. */
  get today(): number { return activeToday({ ...this.state, utcOffsetMinutes: this.around.utcOffset(this.around.now()) }, this.around.now(), config) }
  /** What the next activity would be, without starting it. */
  peek(): Plan { return planNext({ ...this.state, utcOffsetMinutes: this.around.utcOffset(this.around.now()) }, this.around.graph, this.around.now()) }

  private dayOf(at: number) { return studyDay(at, this.around.utcOffset(at), config.time.startsAtHour) }

  private async log(...added: NewEvent[]): Promise<void> {
    // A clock that was set back must not put new events before old ones.
    const at = Math.max(this.around.now(), ...this.events.slice(-1).filter(({ id }) => originOf(id).device === this.around.device).map((event) => event.at))
    const events = added.map((event, i) => ({ id: eventId(this.around.device, this.number + 1 + i), at, schema: schemaOf(event), ...event }) as StudyEvent)
    await this.around.save(events)
    this.number += events.length
    this.events = [...this.events, ...events]
    for (const event of events) {
      if (event.type === 'session_started') this.before = this.state
      this.state = apply(this.state, event, this.around.graph)
    }
  }
  private inTurn<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work)
    this.queue = result.catch(() => {})
    return result
  }
  /** Whether this is still what the student sees. A second tap on the same button is about something already left. */
  private isAt(id: string, stage: View['stage']) { const { view } = this; return view.stage === stage && view.stage !== 'closed' && view.id === id }
  /** Time that may still count today. The daily limit is hard, whatever the clock says. */
  private within(ms: number) { return Math.round(Math.max(0, Math.min(ms, this.remaining))) }

  /** Opens today's session, or goes on with it. `keep` shows an unanswered activity of an earlier session again. */
  start(keep: boolean): Promise<EndReason | undefined> {
    return this.inTurn(async () => {
      if (this.isOpen && this.view.stage !== 'closed') return undefined
      const last = viewOf(this.events.filter(({ type }) => type !== 'session_completed'))
      const unfinished = keep && last !== 'between' && last.stage === 'activity' && this.canStillAsk(last.activity) ? last.activity : undefined
      if (!this.isOpen) {
        const wasOpen = this.events.findLast(({ type }) => type === 'session_started' || type === 'session_completed')?.type === 'session_started'
        const at = this.around.now()
        if (wasOpen) await this.log({ type: 'session_completed', activeMs: 0 })
        await this.log({ type: 'session_started', session: eventId(this.around.device, this.number + 1), utcOffsetMinutes: this.around.utcOffset(at), engine: config.version, content: this.around.content })
      }
      if (!unfinished || this.remaining < config.time.smallestMinutes * minute) return this.advance()
      await this.log({ type: 'activity_presented', activity: unfinished })
      return undefined
    })
  }
  private canStillAsk({ concept, item, part }: Activity): boolean {
    const logic = this.around.graph.get(concept)?.concept
    return Boolean(logic && (item ? logic.items.some(({ id }) => id === item) : [...logic.explanations, ...logic.examples].some(({ id }) => id === part)))
  }

  private async advance(): Promise<EndReason | undefined> {
    const plan = this.peek()
    await this.log('activity' in plan ? { type: 'activity_presented', activity: plan.activity } : { type: 'session_completed', activeMs: 0 })
    return 'end' in plan ? plan.end : undefined
  }

  // `id` is the activity the student is looking at, and `ms` the active time since the last call that took it.

  hint(id: string, ms: number): Promise<void> {
    return this.inTurn(async () => { if (this.isAt(id, 'activity')) await this.log({ type: 'hint_used', activeMs: this.within(ms) }) })
  }
  answer(id: string, given: Answer['given'], { correct, misconception, self }: { correct: boolean; misconception?: string | undefined; self?: boolean }, ms: number): Promise<void> {
    return this.inTurn(async () => {
      if (this.isAt(id, 'activity')) await this.log({ type: 'answer_submitted', given, correct, ...(misconception ? { misconception } : {}), ...(self ? { self } : {}), activeMs: this.within(ms) })
    })
  }
  /**
   * "I don't know yet". The lesson follows at once, without another screen in between.
   * When none can, because the topic rests or the time is over, the question stays with its solution.
   */
  unknown(id: string, ms: number): Promise<void> {
    return this.inTurn(async () => {
      const { view } = this
      if (view.stage !== 'activity' || view.id !== id || !view.activity.item) return
      await this.log({ type: 'answer_submitted', given: null, correct: false, activeMs: this.within(ms) })
      const plan = this.peek()
      if ('activity' in plan && !plan.activity.item && plan.activity.concept === view.activity.concept) await this.log({ type: 'activity_presented', activity: plan.activity })
    })
  }
  /** Notes a lesson that the student opened by choice. It changes neither the session nor the time of the day. */
  read(concept: string, ms: number): Promise<void> {
    return this.inTurn(async () => { await this.log({ type: 'lesson_read', concept, readMs: Math.round(ms), utcOffsetMinutes: this.around.utcOffset(this.around.now()) }) })
  }
  /** Leaves an explanation, or the feedback after an answer, and chooses what comes next. */
  next(id: string, ms: number): Promise<EndReason | undefined> {
    return this.inTurn(async () => {
      const { view } = this
      if (view.stage === 'closed' || view.id !== id || (view.stage === 'activity' && view.activity.item)) return undefined
      await this.log({ type: view.stage === 'activity' ? 'explanation_viewed' : 'session_paused', activeMs: this.within(ms) })
      return this.advance()
    })
  }
  /** Keeps the time spent so far. What is open stays open. */
  pause(ms: number): Promise<void> {
    return this.inTurn(async () => { if (this.isOpen && this.within(ms) > 0) await this.log({ type: 'session_paused', activeMs: this.within(ms) }) })
  }
  /** Ends the session now, whatever is open. */
  stop(ms: number): Promise<void> {
    return this.inTurn(async () => { if (this.isOpen) await this.log({ type: 'session_completed', activeMs: this.within(ms) }) })
  }

  /** What happened in the latest session. */
  get summary(): Summary {
    const session = this.events.slice(this.sessionStart), answers = session.filter((event) => event.type === 'answer_submitted')
    return {
      minutes: session.reduce((sum, event) => sum + ('activeMs' in event ? event.activeMs : 0), 0) / minute,
      questions: answers.length, right: answers.filter(({ correct }) => correct).length, lessons: session.filter(({ type }) => type === 'explanation_viewed').length,
      learned: Object.entries(this.state.concepts).filter(([id, { verified }]) => verified > (this.before.concepts[id]?.verified ?? -1)).map(([concept, { verified }]) => ({ concept, level: verified })),
      practised: [...new Set(session.flatMap((event) => event.type === 'activity_presented' ? [event.activity.concept] : []))],
    }
  }
}

export interface Summary { minutes: number; questions: number; right: number; lessons: number; /** Concepts mastered at a new highest level. */ learned: { concept: string; level: number }[]; practised: string[] }
