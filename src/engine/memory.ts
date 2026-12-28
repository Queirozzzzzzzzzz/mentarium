/** Forgetting and review timing. The only place that knows about FSRS. */
import { FSRS6Algorithm, FSRS6_DEFAULT_WEIGHTS, FSRS6_MODEL_BOUNDS } from 'ts-fsrs/models/fsrs-6'
import { day } from '../core/time.ts'

export interface Memory { stability: number; difficulty: number; at: number }
/** 1 forgot, 2 remembered with help, 3 remembered, 4 remembered with ease. */
export type Grade = 1 | 2 | 3 | 4

const fsrs = new FSRS6Algorithm([...FSRS6_DEFAULT_WEIGHTS], false, FSRS6_MODEL_BOUNDS)

export const recall = (memory: Memory, at: number): number => fsrs.forgetting_curve(Math.max(0, (at - memory.at) / day), memory.stability)

/** When recall falls to 0.9, which is also `reviews.targetRecall`. FSRS measures stability as the days until then. */
export const dueAt = (memory: Memory): number => memory.at + memory.stability * day

/** `pace` below 1 makes the time between reviews grow more slowly, for a student who forgets sooner than most. */
export function remember(memory: Memory | undefined, grade: Grade, at: number, pace = 1): Memory {
  const state = memory ? fsrs.next_state(memory, Math.max(0, (at - memory.at) / day), grade) : fsrs.next_state(null, 0, grade)
  const before = memory?.stability ?? 0, gained = state.stability - before
  return { stability: gained > 0 ? before + gained * pace : state.stability, difficulty: state.difficulty, at }
}
