/**
 * The append-only log that everything else is computed from. Events record facts
 * ("answered 12 after one hint"), never conclusions ("mastered").
 */
export interface EventBase {
  id: string
  /** Milliseconds since 1970. */
  at: number
  schema: 1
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
  /** The answer and what the app told the student about it. `self` marks open answers graded by the student. */
  | { type: 'answer_submitted'; given: number | string | number[]; correct: boolean; misconception?: string; self?: boolean; activeMs: number }
  | { type: 'explanation_viewed'; activeMs: number }
  | { type: 'session_paused'; activeMs: number }
  | { type: 'session_completed'; activeMs: number }
  | { type: 'settings_changed'; settings: Record<string, unknown> }
)
