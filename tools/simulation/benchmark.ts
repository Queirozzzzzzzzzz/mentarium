/** Times the engine with one year of study. The same code runs on this computer and inside the Android app. */
import { seedFor } from '../../src/core/random.ts'
import { day } from '../../src/core/time.ts'
import { config } from '../../src/engine/config.ts'
import { planNext } from '../../src/engine/plan.ts'
import { apply, replay } from '../../src/engine/state.ts'
import { syntheticCurriculum } from './curriculum.ts'
import { simulate } from './run.ts'
import { students } from './student.ts'

export interface Timing { events: number; megabytes: number; concepts: number; median: number; worst: number; replay: number; /** Identifies every choice and answer of the year. */ fingerprint: number }

export function benchmark(): Timing {
  const graph = syntheticCurriculum()
  // Someone strong opens every level and most concepts, which gives the engine the most to compare.
  const { events, end } = simulate(students.nearlyReady, graph, { days: 365 })
  const text = JSON.stringify(events)
  const began = performance.now()
  const state = replay(events, graph)
  const replayed = performance.now() - began
  // What the student waits for: recording an answer, then choosing what comes next. Every fifth one starts a new day.
  const last = events.findLast(({ type }) => type === 'explanation_viewed')!
  const times = Array.from({ length: 60 }, (_, i) => {
    const at = end + (Math.floor(i / 5) + i / 1440) * day, start = performance.now()
    planNext(apply(state, { ...last, id: `t${i}`, at }, graph, config), graph, at, config)
    return performance.now() - start
  }).sort((a, b) => a - b)
  return { events: events.length, megabytes: text.length / 1e6, concepts: graph.size, median: times[30]!, worst: times.at(-1)!, replay: replayed, fingerprint: seedFor(text, 0) }
}
