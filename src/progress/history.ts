/** What happened on each day, read from the log. Facts only: nothing here is an estimate. */
import type { StudyEvent } from '../core/events.ts'
import { studyDay } from '../core/time.ts'
import { config } from '../engine/config.ts'

/** Answers that the app checked. The ones students compared with a solution by themselves are counted apart. */
export interface Answers { questions: number; right: number; /** Right after a hint. Included in `right`. */ helped: number; self: number }
export interface Day extends Answers {
  /** See `studyDay`. */
  day: number
  ms: number
  /** Time in lessons opened by choice. Not part of `ms`. */
  readMs: number
  lessons: number
  /** In the order in which they appeared. */
  concepts: string[]
  /** A session came to its end: the time of the day was over, or nothing else was worth it. */
  completed: boolean
}
export type DayStatus = 'completed' | 'partial' | 'none' | 'today' | 'outside'

const noAnswers = (): Answers => ({ questions: 0, right: 0, helped: 0, self: 0 })
export interface Answered { at: number; day: number; concept: string; correct: boolean; helped: boolean; self: boolean }

/** `utcOffsetMinutes` is the one of the session, so a trip never moves past days. */
export function historyOf(events: readonly StudyEvent[]): { days: Day[]; answers: Answered[] } {
  const days = new Map<number, Day>(), answers: Answered[] = []
  let offset = 0, started: number | undefined, concept: string | undefined, helped = false
  const dayAt = (at: number, minutes = offset) => {
    const number = studyDay(at, minutes, config.time.startsAtHour)
    let day = days.get(number)
    if (!day) days.set(number, day = { day: number, ms: 0, readMs: 0, lessons: 0, concepts: [], completed: false, ...noAnswers() })
    return day
  }
  for (const event of events) {
    if (event.type === 'session_started') { offset = event.utcOffsetMinutes; started = studyDay(event.at, offset, config.time.startsAtHour); concept = undefined; continue }
    if (event.type === 'settings_changed') continue
    if (event.type === 'lesson_read') { dayAt(event.at, event.utcOffsetMinutes).readMs += event.readMs; continue }
    if (event.type === 'activity_presented') { ({ concept } = event.activity); helped = false; const { concepts } = dayAt(event.at); if (!concepts.includes(concept)) concepts.push(concept); continue }
    const number = studyDay(event.at, offset, config.time.startsAtHour)
    // A session left open is closed when the next one starts. That says nothing about the new day.
    if (event.type === 'session_completed' && number !== started) continue
    const day = dayAt(event.at)
    day.ms += event.activeMs
    if (event.type === 'session_completed') day.completed = true
    else if (event.type === 'hint_used') helped = true
    else if (event.type === 'explanation_viewed') day.lessons++
    else if (event.type === 'answer_submitted' && concept !== undefined) {
      const answer = { at: event.at, day: day.day, concept, correct: event.correct, helped, self: event.self ?? false }
      answers.push(answer)
      count(day, answer)
    }
  }
  return { days: [...days.values()].sort((a, b) => a.day - b.day), answers }
}

function count(total: Answers, { correct, helped, self }: Answered): void {
  if (self) { total.self++; return }
  total.questions++
  if (correct) { total.right++; if (helped) total.helped++ }
}
export function total(answers: Iterable<Answered>): Answers {
  const all = noAnswers()
  for (const answer of answers) count(all, answer)
  return all
}

/** `first` is the first day with study. Days before it, and days to come, are outside the history. */
export function statusOf(day: number, record: Day | undefined, first: number | undefined, today: number): DayStatus {
  if (record?.completed) return 'completed'
  if (record && (record.ms + record.readMs > 0 || record.questions + record.self + record.lessons > 0)) return 'partial'
  if (day === today) return 'today'
  return first === undefined || day < first || day > today ? 'outside' : 'none'
}

/** The weeks of a month, from Sunday to Saturday, as day numbers. `month` counts from 0. */
export function weeksOf(year: number, month: number): (number | undefined)[][] {
  const first = Date.UTC(year, month, 1) / 86_400_000, length = new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
  const cells: (number | undefined)[] = [...Array<undefined>((first + 4) % 7).fill(undefined), ...Array.from({ length }, (_, i) => first + i)]
  while (cells.length % 7 > 0) cells.push(undefined)
  return Array.from({ length: cells.length / 7 }, (_, i) => cells.slice(7 * i, 7 * i + 7))
}
