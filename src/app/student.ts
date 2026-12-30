/** One open profile: joins storage, session, active time and drafts. The screens call it and read from it. */
import type { StudyEvent } from '../core/events.ts'
import { day, minute } from '../core/time.ts'
import { config } from '../engine/config.ts'
import type { Plan } from '../engine/plan.ts'
import { readPreferences, type Preferences } from '../persistence/preferences.ts'
import type { Profile, ProfileStore, Saved, Values } from '../persistence/store.ts'
import { ActiveClock, patienceFor } from '../study/clock.ts'
import { Study, type Answer, type EndReason, type View } from '../study/study.ts'
import { growthOf, isEvidence, type Achievements, type Growth } from '../world/growth.ts'
import type { Content } from './content.ts'

/** What the student has entered for the open activity. */
export interface Input {
  /** A number as typed, a longer answer, or the id of an option. */
  text: string
  /** One typed number per step. */
  steps: string[]
  /** For answers the student compares with a solution: whether it is shown, and the criteria met so far. */
  revealed: boolean
  met: string[]
}
const emptyInput: Input = { text: '', steps: [], revealed: false, met: [] }
/** `ms` is active time that is not in the log yet. It counts only while the log still has `count` events. */
interface Draft { id: string; input: Input; ms: number; count: number }
const isDraft = (value: unknown): value is Draft => typeof value === 'object' && value !== null && 'id' in value && 'input' in value && 'ms' in value

const saveAfter = 400
/** A lesson that was only glanced at is not worth noting. */
const glance = 10_000
/** Achievements are kept among the settings, one by one, so that merging two copies of a profile keeps those of both. */
const achievementKey = 'achievement:'

export interface StudentParts {
  profile: Profile
  store: ProfileStore<StudyEvent>
  content: Content
  now: () => number
  utcOffset: (at: number) => number
  /** Called when the student stops, with a chance to note how much there is and to make a backup. */
  rested: (profile: Profile, ended: boolean) => Promise<void>
}

export class Student {
  preferences: Preferences
  study: Study
  /** Why the last session ended, until the student has seen its summary. */
  ended: EndReason | undefined
  /** The last change could not be saved. What the student sees is still what was kept. */
  unsaved = false
  profile: Profile
  /** When the student last saved a copy, or 0. */
  exportedAt: number
  private parts: StudentParts
  /** Achievements already kept, by this or an earlier version of the app. */
  private kept: Achievements
  private grown: { events: readonly StudyEvent[]; growth: Growth } | undefined
  private draft: Draft | undefined
  /** Runs while the study screen is open. */
  private clock: ActiveClock | undefined
  /** The lesson that the student opened by choice, with a clock of its own. */
  private reading: { concept: string; clock: ActiveClock } | undefined
  /** How much of its time the saved draft knows. */
  private noted = 0
  private minutesShown = 0
  private timer: ReturnType<typeof setTimeout> | undefined
  private preferencesAt = 0
  private closed = false
  private listeners = new Set<() => void>()
  /** Changes whenever something visible did. */
  version = 0

  static async open(parts: StudentParts): Promise<Student> {
    const [data, snapshot] = await Promise.all([parts.store.readAll(), parts.store.readSnapshot().catch(() => undefined)])
    return new Student(parts, data.events, snapshot, data.settings, data.drafts['activity'])
  }
  private constructor(parts: StudentParts, events: StudyEvent[], snapshot: unknown, { preferences, exported, ...others }: Values, draft: Saved | undefined) {
    this.parts = parts
    this.kept = Object.fromEntries(Object.entries(others).flatMap(([key, { value }]) => (key.startsWith(achievementKey) && isEvidence(value) ? [[key.slice(achievementKey.length), value]] : [])))
    this.profile = parts.profile
    this.preferences = readPreferences(preferences?.value)
    this.preferencesAt = preferences?.at ?? 0
    this.exportedAt = exported?.at ?? 0
    this.draft = isDraft(draft?.value) ? draft.value : undefined
    this.study = new Study(events, {
      graph: parts.content.graph, content: parts.content.index.version, device: parts.profile.device, now: parts.now, utcOffset: parts.utcOffset,
      save: async (events) => { if (this.closed) throw new Error('This profile is closed'); await parts.store.merge({ events }) },
    }, snapshot)
  }

  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private changed() { this.version++; for (const listener of this.listeners) listener() }

  /** Runs something that saves. The screen never moves on when saving fails. */
  private async attempt<T>(work: () => Promise<T>): Promise<T | undefined> {
    try {
      const result = await work()
      this.unsaved = false
      return result
    } catch (error) {
      console.warn(error)
      this.unsaved = true
      return undefined
    } finally { this.changed() }
  }

  get content(): Content { return this.parts.content }
  get view(): View { return this.study.view }
  get input(): Input { const { view } = this; return view.stage !== 'closed' && this.draft?.id === view.id ? this.draft.input : emptyInput }
  /** Active time today, including what is not in the log yet. */
  get today(): number { return Math.min(config.time.dailyMinutes * minute, this.study.today + (this.clock?.ms ?? 0)) }
  get limit(): number { return config.time.dailyMinutes * minute }
  /** Whether the student left something open that can still be answered today or taken up again. */
  get unfinished(): boolean { const { view } = this.study; return this.study.isOpen ? view.stage !== 'closed' : this.keepsDraft }
  private get keepsDraft(): boolean {
    const presented = this.study.events.findLast(({ type }) => type === 'activity_presented' || type === 'answer_submitted')
    const { draft } = this
    return presented?.type === 'activity_presented' && draft?.id === presented.id && (draft.input.text !== '' || draft.input.steps.some(Boolean))
  }
  /** What comes next: the open activity, or the engine's choice. */
  get upcoming(): Plan { const { view } = this.study; return this.study.isOpen && view.stage !== 'closed' ? { activity: view.activity } as Plan : this.study.peek() }

  async setPreferences(preferences: Preferences): Promise<void> {
    this.preferences = preferences
    this.changed()
    // Later choices always win, even right after the clock was set back.
    this.preferencesAt = Math.max(this.parts.now(), this.preferencesAt + 1)
    await this.attempt(() => this.parts.store.merge({ settings: { preferences: { value: preferences, at: this.preferencesAt } } }))
  }
  /** What study has made grow. An achievement stays even if a later version of the engine would judge the same answers differently. */
  get growth(): Growth {
    const { events } = this.study
    if (this.grown?.events !== events) {
      const growth = growthOf(events, this.parts.content.graph)
      this.grown = { events, growth: { ...growth, achievements: { ...this.kept, ...growth.achievements } } }
    }
    return this.grown.growth
  }
  /** Writes down the achievements that are new. */
  async keepGrowth(): Promise<void> {
    const fresh = Object.entries(this.growth.achievements).filter(([id]) => !this.kept[id])
    if (this.closed || fresh.length === 0) return
    try {
      await this.parts.store.merge({ settings: Object.fromEntries(fresh.map(([id, value]) => [achievementKey + id, { value, at: value.at }])) })
      this.kept = { ...this.kept, ...Object.fromEntries(fresh) }
    } catch (error) { console.warn(error) }
  }
  async exported(): Promise<void> {
    this.exportedAt = this.parts.now()
    await this.attempt(() => this.parts.store.merge({ settings: { exported: { value: true, at: this.exportedAt } } }))
  }
  /** Only a copy elsewhere survives losing the device or its browser data. */
  get needsCopy(): boolean { const first = this.study.events[0]?.at; return first !== undefined && this.parts.now() - Math.max(first, this.exportedAt) > 14 * day }
  rename(name: string) { this.profile = { ...this.profile, name }; this.changed() }

  // The session. Each call is about what the student sees, so late or repeated taps do nothing.

  async begin(): Promise<void> {
    this.ended = undefined
    const { keepsDraft, draft } = this
    await this.attempt(async () => {
      this.ended = await this.study.start(keepsDraft)
      const { view } = this.study
      // The same question under a new id, on a new day: what was typed belongs to it too.
      if (keepsDraft && draft && view.stage === 'activity' && view.id !== draft.id) this.draft = { ...draft, id: view.id, ms: 0 }
    })
    if (this.study.view.stage !== 'closed') { this.watch(); if (keepsDraft) await this.saveDraft() }
    else if (this.ended) await this.rest(true)
  }
  /** Starts counting time for what is now on the screen. */
  private watch() {
    const { view } = this.study
    if (view.stage === 'closed') { this.clock = undefined; return }
    const { concept, item, kind } = view.activity, logic = this.parts.content.graph.get(concept)?.concept
    const minutes = item ? logic?.items.find(({ id }) => id === item)?.minutes : kind === 'explanation' ? logic?.minutes : 4
    this.clock ??= new ActiveClock(this.parts.now)
    const waiting = this.draft?.id === view.id && this.draft.count === this.study.events.length ? this.draft.ms : 0
    this.clock.restart(patienceFor(minutes ?? 0), waiting)
    this.noted = 0
  }
  private take() { this.noted = 0; return this.clock?.take() ?? 0 }
  /** Keeps the time if it could not be saved. */
  private async spend<T>(work: (id: string, ms: number) => Promise<T>): Promise<T | undefined> {
    const { view } = this.study
    if (view.stage === 'closed') return undefined
    const ms = this.take()
    const result = await this.attempt(() => work(view.id, ms))
    if (this.unsaved) this.clock?.give(ms)
    return result
  }

  write(input: Partial<Input>): void {
    const { view } = this.study
    if (view.stage !== 'activity') return
    this.draft = { id: view.id, input: { ...this.input, ...input }, ms: 0, count: 0 }
    this.clock?.touch()
    this.changed()
    clearTimeout(this.timer)
    this.timer = setTimeout(() => { void this.saveDraft() }, saveAfter)
  }
  private async saveDraft(ms = this.clock?.ms ?? 0): Promise<void> {
    clearTimeout(this.timer)
    const { view } = this.study
    if (this.closed || view.stage !== 'activity') return
    this.noted = ms
    this.draft = { id: view.id, input: this.input, ms, count: this.study.events.length }
    try { await this.parts.store.merge({ drafts: { activity: { value: this.draft, at: this.parts.now() } } }) } catch { if (!this.closed) { this.unsaved = true; this.changed() } }
  }

  hint(): Promise<void> { return this.spend((id, ms) => this.study.hint(id, ms)).then(() => {}) }
  async answer(given: Answer['given'], result: { correct: boolean; misconception?: string | undefined; self?: boolean }): Promise<void> {
    await this.spend((id, ms) => this.study.answer(id, given, result, ms))
  }
  /** "I don't know yet". */
  async unknown(): Promise<void> {
    await this.spend((id, ms) => this.study.unknown(id, ms))
    if (!this.unsaved && this.study.view.stage === 'activity') this.watch()
  }
  async next(): Promise<void> {
    const end = await this.spend((id, ms) => this.study.next(id, ms))
    if (this.unsaved) return
    if (this.study.view.stage === 'closed') { this.ended = end ?? 'nothing-worth-it'; await this.rest(true) } else this.watch()
    this.changed()
  }

  // A lesson opened by choice. It is never open together with the session, and its time never enters the time of the day.

  openLesson(concept: string): void {
    this.reading = { concept, clock: new ActiveClock(this.parts.now, patienceFor(this.parts.content.graph.get(concept)?.concept.minutes ?? 0)) }
  }
  async closeLesson(): Promise<void> {
    const { reading } = this
    this.reading = undefined
    await this.noteLesson(reading)
  }
  private async noteLesson(reading: Student['reading']): Promise<void> {
    if (!reading || this.closed || reading.clock.ms < glance) return
    const ms = reading.clock.take()
    await this.attempt(() => this.study.read(reading.concept, ms))
    if (this.unsaved) reading.clock.give(ms); else await this.rest(false)
  }

  touch(): void { this.clock?.touch(); this.reading?.clock.touch() }
  /** The app went to the background, perhaps for good. */
  hide(): void {
    this.reading?.clock.hide()
    void this.noteLesson(this.reading)
    if (!this.clock) return
    this.clock.hide()
    const ms = this.take()
    void this.saveDraft(ms)
    void this.attempt(() => this.study.pause(ms)).then(() => this.rest(false))
  }
  show(): void { this.clock?.show(); this.reading?.clock.show() }
  /** Called about once a second while studying. Ends the session when the time of the day is over, whatever is open. */
  tick(): void {
    if (!this.clock || this.study.view.stage === 'closed' || !this.study.isOpen) return
    if (this.clock.ms < this.study.remaining) {
      // Even without typing, a crash loses little of the time.
      if (this.clock.ms - this.noted > 20_000) void this.saveDraft()
      const minutes = Math.floor(this.today / minute)
      if (minutes !== this.minutesShown) { this.minutesShown = minutes; this.changed() }
      return
    }
    const ms = this.take()
    this.clock = undefined
    void this.saveDraft(ms)
    void this.attempt(() => this.study.stop(ms)).then(() => { this.ended = 'daily-limit'; this.changed(); return this.rest(true) })
  }
  /** Back to the home screen. Everything stays as it is. */
  async leave(): Promise<void> {
    // At once, because the student may be back before everything is saved.
    const ms = this.take()
    this.clock = undefined
    await this.saveDraft(ms)
    await this.attempt(() => this.study.pause(ms))
    await this.rest(false)
  }
  seen(): void { this.ended = undefined; this.changed() }

  /** Notes and copies that only make things faster or safer. The log does not need them. */
  private async rest(ended: boolean): Promise<void> {
    if (this.closed) return
    this.profile = { ...this.profile, usedAt: this.parts.now(), events: this.study.events.length }
    if (ended && this.preferences.world) await this.keepGrowth()
    try {
      await this.parts.store.writeSnapshot(this.study.snapshot)
      await this.parts.rested(this.profile, ended)
    } catch (error) { console.warn(error) }
  }

  /** From here on nothing more is written. */
  async close(): Promise<void> {
    if (this.clock) await this.leave()
    await this.closeLesson()
    this.closed = true
    clearTimeout(this.timer)
    this.parts.store.close()
  }
  /** Another window took over: stop at once. */
  abandon(): void { this.closed = true; this.clock = this.reading = undefined; clearTimeout(this.timer); this.parts.store.close() }
}
