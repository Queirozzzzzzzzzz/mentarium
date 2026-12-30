/**
 * The append-only log that everything else is computed from. Events record facts
 * ("answered 12 after one hint"), never conclusions ("mastered").
 */
export interface EventBase {
  /** `<device>.<number>`, unique everywhere. Numbers count up on each device. */
  id: string
  /** Milliseconds since 1970. */
  at: number
  /** 2 marks what versions before 1.1 of the content cannot read: `lesson_read`, and an answer without `given`. They then ask for an update, instead of calling a copy damaged. */
  schema: 1 | 2
}

/** One thing to do now. `why` and `terms` keep the reason it was chosen. */
export interface Activity {
  kind: 'probe' | 'explanation' | 'example' | 'exercise' | 'review'
  concept: string
  level: string
  /** Present for probes, exercises and reviews. */
  item?: string
  seed?: number
  /** The explanation or example shown. */
  part?: string
  /** The concept that made this check necessary, when it is a prerequisite of it. */
  onBehalfOf?: string
  why: string
  terms: { exam: number; retention: number; information: number; depth: number; minutes: number; fit: number }
}

/** `activeMs` is the active time since the previous event that carried it. */
export type StudyEvent = EventBase & (
  | { type: 'session_started'; session: string; utcOffsetMinutes: number; engine: string; content: string }
  | { type: 'activity_presented'; activity: Activity }
  | { type: 'hint_used'; activeMs: number }
  /** The answer and what the app told the student about it. `given` is null for "I don't know yet". `self` marks open answers graded by the student. */
  | { type: 'answer_submitted'; given: number | string | number[] | null; correct: boolean; misconception?: string; self?: boolean; activeMs: number }
  | { type: 'explanation_viewed'; activeMs: number }
  /**
   * A lesson that the student opened by choice, inside a session or not. Its time is `readMs` and not `activeMs` on purpose:
   * whatever adds up active time, such as the daily limit, never sees it.
   */
  | { type: 'lesson_read'; concept: string; readMs: number; utcOffsetMinutes: number }
  | { type: 'session_paused'; activeMs: number }
  | { type: 'session_completed'; activeMs: number }
  | { type: 'settings_changed'; settings: Record<string, unknown> }
)

/** The `schema` of a new event. */
export const schemaOf = (event: { type: StudyEvent['type']; given?: unknown }): 1 | 2 => (event.type === 'lesson_read' || (event.type === 'answer_submitted' && event.given === null) ? 2 : 1)

export const eventId = (device: string, number: number): string => `${device}.${number}`
export function originOf(id: string): { device: string; number: number } {
  const dot = id.lastIndexOf('.')
  return { device: id.slice(0, dot), number: Number(id.slice(dot + 1)) }
}

/**
 * The one order in which a log is read, whatever the order in which its events arrived.
 * Sessions of two devices never mix, even when their times overlap: an answer always follows its own question.
 */
export function inOrder(events: readonly StudyEvent[]): StudyEvent[] {
  const list = events.map((event) => ({ event, ...originOf(event.id), start: event.at }))
  list.sort((a, b) => (a.device < b.device ? -1 : a.device > b.device ? 1 : a.number - b.number))
  let device: string | undefined, session: number | undefined
  for (const entry of list) {
    if (entry.device !== device) { device = entry.device; session = undefined }
    if (entry.event.type === 'session_started') session = entry.event.at
    entry.start = session ?? entry.event.at
    if (entry.event.type === 'session_completed') session = undefined
  }
  // Sorting is stable, so each device keeps its own order.
  return list.sort((a, b) => a.start - b.start || (a.device < b.device ? -1 : a.device > b.device ? 1 : 0)).map(({ event }) => event)
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown) => typeof value === 'string'
const isAmount = (value: unknown) => typeof value === 'number' && Number.isFinite(value)
const isTime = (value: unknown) => isAmount(value) && (value as number) >= 0 && (value as number) <= 86_400_000
const isGiven = (value: unknown) => value === null || isAmount(value) || isText(value) || (Array.isArray(value) && value.every(isAmount))
const isActivity = (value: unknown) => isObject(value) && [value['kind'], value['concept'], value['level'], value['why']].every(isText)
  && [value['item'], value['part'], value['onBehalfOf']].every((part) => part === undefined || isText(part)) && (value['seed'] === undefined || isAmount(value['seed']))
  && isObject(value['terms']) && Object.values(value['terms']).every(isAmount)
const shapes: Record<StudyEvent['type'], (event: Record<string, unknown>) => boolean> = {
  session_started: (event) => isText(event['session']) && isAmount(event['utcOffsetMinutes']) && isText(event['engine']) && isText(event['content']),
  activity_presented: (event) => isActivity(event['activity']),
  hint_used: (event) => isTime(event['activeMs']),
  answer_submitted: (event) => isGiven(event['given']) && typeof event['correct'] === 'boolean' && (event['misconception'] === undefined || isText(event['misconception'])) && isTime(event['activeMs']),
  explanation_viewed: (event) => isTime(event['activeMs']),
  lesson_read: (event) => isText(event['concept']) && isTime(event['readMs']) && isAmount(event['utcOffsetMinutes']),
  session_paused: (event) => isTime(event['activeMs']),
  session_completed: (event) => isTime(event['activeMs']),
  settings_changed: (event) => isObject(event['settings']),
}
/** For events that come from outside, such as an imported file. */
export function isStudyEvent(value: unknown): value is StudyEvent {
  return isObject(value) && typeof value['id'] === 'string' && /^.+\.\d+$/.test(value['id']) && isAmount(value['at']) && typeof value['type'] === 'string' && Object.hasOwn(shapes, value['type']) && shapes[value['type'] as StudyEvent['type']](value)
    && value['schema'] === schemaOf(value as unknown as StudyEvent)
}
