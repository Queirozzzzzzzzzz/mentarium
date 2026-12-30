/** Turns the event log into what is known about the student. Pure: the same log always gives the same state. */
import type { Activity, StudyEvent } from '../core/events.ts'
import { day, minute, studyDay } from '../core/time.ts'
import { defaultTargets, type Targets } from '../exams/targets.ts'
import { levels, type Area, type Item } from '../knowledge/content.ts'
import type { Graph, Node } from '../knowledge/graph.ts'
import { config as defaults, type Config } from './config.ts'
import { bell, expectedSuccess, guessOf, learnFrom, meanOf, shift, sureness, varianceOf } from './mastery.ts'
import { recall, remember, type Grade, type Memory } from './memory.ts'

export type Cause = keyof Config['causes']['start']

interface Estimate {
  belief: number[]
  mean: number
  variance: number
  /** Probability of being sufficient for each level. */
  sure: number[]
}
export interface ConceptState extends Estimate {
  /** Direct answers. Zero means that everything known comes from related concepts. */
  answers: number
  /** Unassisted successes, one per family and level. */
  successes: { family: string; level: number; unfamiliar: boolean }[]
  /** Right answers at each level, with or without help, and the time of the last answer. */
  right: number[]
  answeredAt: number
  /** Highest level mastered now, or -1. */
  mastered: number
  /** Highest level ever mastered, and ever remembered after a long time. */
  verified: number
  retained: number
  memory?: Memory
  seen: Record<string, { times: number; at: number }>
  lessons: Record<string, number>
  /** What has been shown since the last wrong answer. */
  taught: 'nothing' | 'explanation' | 'example'
  /** The level of the last lesson, or -1. */
  taughtLevel: number
  /** Whether nothing was answered since that lesson. */
  justTaught: boolean
  /** An unexplained wrong answer waits for help, or for another try when it looked like a slip. `lesson`: the student said "I don't know yet", so the lesson comes before anything else. */
  pending: 'none' | 'help' | 'retry' | 'lesson'
  /** The level of that answer. */
  pendingLevel: number
  /** Wrong answers in a row that came after teaching. */
  failedLessons: number
  prerequisitesCheckedAt: number
  restUntil: number
  /** Rests since the last level was mastered. Each is twice as long as the one before. */
  rests: number
  causes: Record<Cause, number>
  misconception?: string
}

export interface State {
  engine: string
  startedAt: number
  utcOffsetMinutes: number
  targets: Targets
  dailyMinutes: number
  concepts: Record<string, ConceptState>
  /** Active time per study day, for the last seven days with study. */
  days: { day: number; ms: number; reviewMs: number }[]
  areaAt: Partial<Record<Area, number>>
  /** When the student last read the lesson of a concept by choice. */
  readAt: Record<string, number>
  /** Usual time divided by expected time. */
  pace: number
  /** How well lessons work for this student, compared with what the configuration expects. */
  lessonEffect: number
  /** Questions about something once answered right, asked again days later while it was still being learned. */
  delayed: { asked: number; surprise: number }
  current?: Activity & { hints: number; ms: number }
  /** Newest last, within the current session. */
  recent: { concept: string; area: Area; correct?: boolean }[]
  sessions: number
  lastDeepSession: number
  presented: number
}

export const initialState = (config: Config = defaults): State => ({
  engine: config.version, startedAt: 0, utcOffsetMinutes: 0, targets: defaultTargets, dailyMinutes: config.time.dailyMinutes, concepts: {}, days: [], areaAt: {}, readAt: {}, pace: 1, lessonEffect: 1, delayed: { asked: 0, surprise: 0 }, recent: [], sessions: 0, lastDeepSession: -config.time.deepEvery, presented: 0,
})

function estimate(belief: number[], config: Config): Estimate {
  const mean = meanOf(belief)
  return { belief, mean, variance: varianceOf(belief, mean), sure: sureness(belief, config) }
}

/** The belief about a concept nobody has asked about. It starts wide, and follows what the student shows in the same area. */
export function priorsFor(state: State, graph: Graph, config: Config): (area: Area) => number[] {
  const { mean, spread, smallestSpread, weight } = config.prior
  const areas = new Map<Area, { count: number; sum: number; squares: number }>()
  const totals = (area: Area) => { let known = areas.get(area); if (!known) areas.set(area, known = { count: weight, sum: mean * weight, squares: (spread * spread + mean * mean) * weight }); return known }
  for (const id in state.concepts) {
    const known = state.concepts[id]!, area = graph.get(id)?.concept.area
    if (known.answers === 0 || !area) continue
    const total = totals(area)
    total.count++; total.sum += known.mean; total.squares += known.variance + known.mean * known.mean
  }
  return (area) => {
    const { count, sum, squares } = totals(area), center = sum / count, variance = squares / count - center * center
    return bell(center, Math.max(smallestSpread, Math.sqrt(variance)))
  }
}

export function freshConcept(belief: number[], config: Config): ConceptState {
  return {
    ...estimate(belief, config), answers: 0, successes: [], right: levels.map(() => 0), answeredAt: 0, mastered: -1, verified: -1, retained: -1, seen: {}, lessons: {}, taught: 'nothing', taughtLevel: -1, justTaught: false, pending: 'none', pendingLevel: -1,
    failedLessons: 0, prerequisitesCheckedAt: -1, restUntil: 0, rests: 0, causes: { ...config.causes.start },
  }
}

export const isDeep = (item: Item, config: Config): boolean => item.minutes >= config.time.deepMinutes
export const activeToday = (state: State, at: number, config: Config): number => state.days.find(({ day }) => day === studyDay(at, state.utcOffsetMinutes, config.time.startsAtHour))?.ms ?? 0

function masteredLevel(concept: ConceptState, node: Node, config: Config): number {
  let reached = -1
  for (const level of node.levels) {
    const proofs = concept.successes.filter((success) => success.level >= level)
    const enough = concept.sure[level]! >= config.mastery.reach && new Set(proofs.map(({ family }) => family)).size >= config.mastery.families && proofs.filter(({ unfamiliar }) => unfamiliar).length >= config.mastery.unfamiliar
    if (enough || (level <= concept.mastered && concept.sure[level]! >= config.mastery.keep)) reached = level
  }
  return reached
}

/** Reads and changes `state` in place. Concept states are replaced, never changed. */
function advance(state: State, event: StudyEvent, graph: Graph, config: Config): void {
  const { at } = event
  const conceptOf = (id: string): ConceptState => state.concepts[id] ?? freshConcept(priorsFor(state, graph, config)(graph.get(id)!.concept.area), config)

  if ('activeMs' in event) {
    const today = studyDay(at, state.utcOffsetMinutes, config.time.startsAtHour)
    const review = state.current?.kind === 'review' ? event.activeMs : 0
    const known = state.days.find((entry) => entry.day === today)
    const entry = { day: today, ms: (known?.ms ?? 0) + event.activeMs, reviewMs: (known?.reviewMs ?? 0) + review }
    state.days = [...state.days.filter((other) => other.day !== today && other.day > today - 7), entry]
    if (state.current) state.current = { ...state.current, ms: state.current.ms + event.activeMs }
  }

  switch (event.type) {
    case 'session_started':
      if (state.startedAt === 0) state.startedAt = at
      state.utcOffsetMinutes = event.utcOffsetMinutes
      state.sessions++
      state.recent = []
      delete state.current
      return
    case 'settings_changed': {
      const { targets, dailyMinutes } = event.settings as { targets?: Targets; dailyMinutes?: number }
      if (targets) state.targets = targets
      if (dailyMinutes) state.dailyMinutes = Math.min(config.time.dailyMinutes, dailyMinutes)
      return
    }
    case 'activity_presented': {
      state.current = { ...event.activity, hints: 0, ms: 0 }
      state.presented++
      const node = graph.get(event.activity.concept)
      const item = node?.concept.items.find(({ id }) => id === event.activity.item)
      if (item && isDeep(item, config)) state.lastDeepSession = state.sessions
      const waiting = event.activity.onBehalfOf
      if (waiting && graph.has(waiting)) state.concepts[waiting] = { ...conceptOf(waiting), prerequisitesCheckedAt: conceptOf(waiting).failedLessons }
      return
    }
    case 'hint_used':
      if (state.current) state.current = { ...state.current, hints: state.current.hints + 1 }
      return
    case 'explanation_viewed': {
      const current = state.current, node = current && graph.get(current.concept)
      if (!current?.part || !node) return
      const before = conceptOf(current.concept), kind = current.kind === 'example' ? 'example' : 'explanation'
      const belief = shift(before.belief, Math.min(1, config.change[kind][0]! * state.lessonEffect), config.change[kind][1]!)
      state.concepts[current.concept] = { ...before, ...estimate(belief, config), lessons: { ...before.lessons, [current.part]: at }, taught: kind, taughtLevel: levels.indexOf(current.level as (typeof levels)[number]), justTaught: true, pending: 'none' }
      state.recent = [...state.recent, { concept: current.concept, area: node.concept.area }]
      delete state.current
      return
    }
    case 'answer_submitted': {
      const current = state.current, node = current && graph.get(current.concept)
      const item = node?.concept.items.find(({ id }) => id === current?.item)
      if (!current || !node || !item) return
      // A gap found by sampling an area is taught before the area counts as visited.
      if (event.correct || state.concepts[current.concept]?.taught !== 'nothing') state.areaAt[node.concept.area] = at
      const known = conceptOf(current.concept), { rate, least, most } = config.lessonEffect
      if (known.justTaught) state.lessonEffect = Math.min(most, Math.max(least, state.lessonEffect + rate * (Number(event.correct) - expectedSuccess(known.belief, levels.indexOf(item.level), guessOf(item, config), config))))
      state.concepts[current.concept] = answered(known, node, item, current, event, state, config)
      supportPrerequisites(node, item, event.correct && current.hints === 0, at, state, conceptOf, config)
      // Saying "I don't know yet" is quick, whatever the pace of the student.
      if (event.given !== null) state.pace = Math.min(2.5, Math.max(0.5, 0.9 * state.pace + 0.1 * (current.ms / (item.minutes * minute))))
      state.recent = [...state.recent, { concept: current.concept, area: node.concept.area, correct: event.correct }]
      delete state.current
      return
    }
    case 'lesson_read':
      // Reading shows interest, not knowledge. It only changes what the next answers prove.
      if (graph.has(event.concept)) state.readAt = { ...state.readAt, [event.concept]: at }
      return
    case 'session_paused':
      return
    case 'session_completed':
      delete state.current
  }
}

type Answer = Extract<StudyEvent, { type: 'answer_submitted' }>

/** Whether the lesson was opened by choice so recently that a right answer may only repeat it. */
export const readRecently = (state: State, id: string, at: number, { evidence }: Config): boolean => at - (state.readAt[id] ?? -Infinity) < evidence.readingDays * day

/** How much an unaided answer to this item would count now. */
export function evidenceOf(known: ConceptState, node: Node, item: Item, at: number, { evidence }: Config): number {
  const own = item.type === 'open' || item.type === 'essay' ? evidence.selfGraded : 1
  const last = known.seen[item.id]
  if (last) {
    const taughtSince = Object.values(known.lessons).some((lesson) => lesson > last.at)
    const start = Object.keys(item.params).length === 0 ? evidence.sameText : taughtSince ? evidence.newNumbersAfterLesson : evidence.newNumbers
    return own * (start + (1 - start) * Math.min(1, (at - last.at) / day / evidence.repeatDays))
  }
  const familyToday = node.concept.items.some((other) => other.family === item.family && at - (known.seen[other.id]?.at ?? -Infinity) < day)
  return familyToday ? own * evidence.sameFamilyToday : own
}

function answered(before: ConceptState, node: Node, item: Item, current: NonNullable<State['current']>, event: Answer, state: State, config: Config): ConceptState {
  const { at, correct } = event, unknown = event.given === null, helped = current.hints > 0 || readRecently(state, current.concept, at, config)
  // Nobody guesses by saying "I don't know yet".
  const level = levels.indexOf(item.level), guess = unknown ? 0 : guessOf(item, config), { evidence, change, mastery } = config
  const recalled = before.memory ? recall(before.memory, at) : 1

  const last = before.seen[item.id]
  const weight = evidenceOf(before, node, item, at, config) * (helped && correct ? evidence.afterHint : 1)

  // What may have been forgotten since the last time, then the answer, then what the feedback may have taught.
  const faded = recalled < 1 ? shift(before.belief, 1 - recalled, -change.forgetting) : before.belief
  if (current.kind !== 'review' && before.right[level]! > 0 && at - before.answeredAt > config.forgetting.after * day) {
    state.delayed = { asked: state.delayed.asked + 1, surprise: state.delayed.surprise + Number(correct) - expectedSuccess(before.belief, level, guess, config) }
  }
  const judged = learnFrom(faded, correct, level, guess, weight, config)
  const [chance, distance] = correct ? change.rightAnswer : unknown ? [0, 0] : change.wrongAnswer
  const belief = shift(judged, chance!, distance!)

  const after: ConceptState = { ...before, ...estimate(belief, config), answers: before.answers + 1, answeredAt: at, right: before.right.map((count, i) => count + Number(correct && i === level)), justTaught: false, seen: { ...before.seen, [item.id]: { times: (last?.times ?? 0) + 1, at } } }

  if (correct) {
    if (!helped && weight >= evidence.useful && !before.successes.some((success) => success.family === item.family && success.level === level)) {
      after.successes = [...before.successes, { family: item.family, level, unfamiliar: item.context === 'unfamiliar' }]
    }
    after.pending = 'none'
    after.failedLessons = 0
    after.causes = { ...config.causes.start }
    delete after.misconception
  } else {
    const slip = !unknown && before.sure[level]! >= config.teaching.slip && before.pending === 'none'
    after.pending = unknown ? 'lesson' : slip ? 'retry' : 'help'
    after.pendingLevel = level
    if (before.taught !== 'nothing' && !slip) after.failedLessons = before.failedLessons + 1
    if (!slip) after.taught = 'nothing'
    if (after.failedLessons >= config.teaching.failedBeforeRest) {
      // Tomorrow, with a fresh start, beats insisting today. If that fails too, other concepts deserve the time first.
      after.restUntil = (studyDay(at, state.utcOffsetMinutes, config.time.startsAtHour) + Math.min(config.teaching.longestRest, 1 << Math.min(before.rests, 20))) * day + config.time.startsAtHour * 60 * minute - state.utcOffsetMinutes * minute
      after.rests = before.rests + 1
      after.failedLessons = 0
      after.prerequisitesCheckedAt = -1
    }
    after.causes = causesAfter(before, node, item, current, event, state, config)
    if (event.misconception) after.misconception = event.misconception
    else if (unknown) delete after.misconception
  }

  after.mastered = masteredLevel(after, node, config)
  // Losing a level means that it has to be shown again, with new evidence.
  if (after.mastered < before.mastered) after.successes = after.successes.filter((success) => success.level <= after.mastered)
  if (after.mastered > before.mastered) after.rests = 0
  after.verified = Math.max(before.verified, after.mastered)

  if (before.memory && at - before.memory.at > day / 2) {
    const quick = current.ms < config.reviews.easyTime * item.minutes * minute * state.pace
    const grade: Grade = !correct ? 1 : helped ? 2 : quick && level >= before.mastered && before.mastered > 0 ? 4 : 3
    after.memory = remember(before.memory, grade, at, memoryPace(state, config))
    if (correct && !helped && at - before.memory.at >= mastery.retainedDays * day) after.retained = Math.max(before.retained, after.mastered)
  } else if (!before.memory && after.mastered >= 0) {
    // Knowledge that needed no lesson here is older, and fades more slowly.
    after.memory = remember(undefined, Object.keys(before.lessons).length === 0 ? 4 : 3, at, memoryPace(state, config))
  }
  if (after.mastered < 0) delete after.memory
  return after
}

function memoryPace({ delayed }: State, { forgetting: { weight, strength, least } }: Config): number {
  return Math.min(1, Math.max(least, 1 + strength * (delayed.surprise / (weight + delayed.asked))))
}

function causesAfter(before: ConceptState, node: Node, item: Item, current: NonNullable<State['current']>, event: Answer, state: State, config: Config): Record<Cause, number> {
  const table = config.causes
  const doubtful = node.prerequisites.some(({ id, level }) => { const needed = state.concepts[id]; return !needed || needed.sure[level]! < 0.95 || (needed.memory && recall(needed.memory, event.at) < config.reviews.targetRecall) })
  const level = levels.indexOf(item.level)
  // "I don't know yet" reveals no mistake. Only when a lesson has already failed may something before it be missing.
  const factors: Partial<Record<Cause, number>>[] = event.given === null ? (doubtful && before.taught !== 'nothing' ? [table.doubtfulPrerequisite] : []) : [
    event.misconception ? table.tagged : item.type === 'choice' ? table.untaggedChoice : table.untaggedNumber,
    ...(current.ms < 0.25 * item.minutes * minute * state.pace ? [table.veryFast] : []),
    ...(before.sure[level]! >= config.teaching.slip ? [table.unexpected] : []),
    ...(doubtful ? [table.doubtfulPrerequisite] : []),
  ]
  const weighed = Object.entries(before.causes).map(([cause, value]) => [cause, factors.reduce((product, factor) => product * (factor[cause as Cause] ?? 1), value)] as const)
  const total = weighed.reduce((sum, [, value]) => sum + value, 0)
  return Object.fromEntries(weighed.map(([cause, value]) => [cause, value / total])) as Record<Cause, number>
}

/** Solving a problem also says something about the concepts it is built on, and counts as a partial review of them. */
function supportPrerequisites(node: Node, item: Item, correct: boolean, at: number, state: State, conceptOf: (id: string) => ConceptState, config: Config): void {
  const { evidence } = config
  for (const { id, level } of node.prerequisites) {
    const before = conceptOf(id)
    const belief = learnFrom(before.belief, correct, level, guessOf(item, config), correct ? evidence.toPrerequisite : evidence.againstPrerequisite, config)
    const after: ConceptState = { ...before, ...estimate(belief, config) }
    if (correct && before.memory && before.mastered <= Math.max(level, 1)) after.memory = { ...before.memory, at: before.memory.at + (at - before.memory.at) * config.reviews.creditFromHarder }
    state.concepts[id] = after
  }
}

export function apply(state: State, event: StudyEvent, graph: Graph, config: Config = defaults): State {
  const next = { ...state, concepts: { ...state.concepts }, areaAt: { ...state.areaAt } }
  advance(next, event, graph, config)
  return next
}

/** Applies a whole log, optionally on top of a saved state. `watch` sees the state after each event, and must not keep or change it. */
export function replay(events: readonly StudyEvent[], graph: Graph, config: Config = defaults, from: State = initialState(config), watch?: (state: Readonly<State>, event: StudyEvent) => void): State {
  const state = { ...from, concepts: { ...from.concepts }, areaAt: { ...from.areaAt } }
  for (const event of events) { advance(state, event, graph, config); watch?.(state, event) }
  return state
}

export type Standing = 'not-assessed' | 'needs-study' | 'learning' | 'mastered' | 'needs-review' | 'retained'
/** The state shown to the student for one concept. `level` is the highest one mastered. */
export function standingOf(concept: ConceptState | undefined, at: number, config: Config = defaults): { standing: Standing; level: number } {
  if (!concept || concept.answers === 0) return { standing: 'not-assessed', level: -1 }
  const level = concept.mastered
  if (level < 0) return { standing: Object.keys(concept.lessons).length > 0 || concept.sure[1]! >= 0.3 ? 'learning' : 'needs-study', level }
  if (concept.memory && recall(concept.memory, at) < config.reviews.targetRecall) return { standing: 'needs-review', level }
  return { standing: concept.retained >= level ? 'retained' : 'mastered', level }
}
