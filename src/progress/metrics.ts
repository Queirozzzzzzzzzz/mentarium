/** What the engine believes about the student now. Everything here is an estimate, except `answers`. */
import { dueAt, recall } from '../engine/memory.ts'
import { standingOf, type Standing, type State } from '../engine/state.ts'
import type { Exam } from '../exams/targets.ts'
import { areas, levels, type Area } from '../knowledge/content.ts'
import type { Graph } from '../knowledge/graph.ts'
import { total, type Answered, type Answers } from './history.ts'

/** From the least to the most solid. */
export const standings = ['not-assessed', 'needs-study', 'learning', 'needs-review', 'mastered', 'retained'] as const satisfies readonly Standing[]

export interface ConceptProgress {
  id: string
  standing: Standing
  /** Highest level mastered now, or -1. */
  level: number
  answers: Answers
  answeredAt: number | undefined
  /** Chance of remembering it today, from 0 to 1. Only for what is mastered. */
  recall: number | undefined
  /** When that chance falls below the target. */
  reviewAt: number | undefined
}
export interface AreaProgress { area: Area; concepts: ConceptProgress[]; answers: Answers }

const isMastered = ({ level }: ConceptProgress) => level >= 0

export function progressOf(state: State, graph: Graph, answers: readonly Answered[], now: number): AreaProgress[] {
  const byConcept = new Map<string, Answered[]>()
  for (const answer of answers) { const list = byConcept.get(answer.concept); if (list) list.push(answer); else byConcept.set(answer.concept, [answer]) }
  const found = new Map<Area, ConceptProgress[]>()
  for (const [id, { concept: { area } }] of graph) {
    const known = state.concepts[id], { standing, level } = standingOf(known, now), given = byConcept.get(id) ?? [], memory = level >= 0 ? known?.memory : undefined
    const list = found.get(area) ?? []
    list.push({ id, standing, level, answers: total(given), answeredAt: given.at(-1)?.at, recall: memory && recall(memory, now), reviewAt: memory && dueAt(memory) })
    found.set(area, list)
  }
  return areas.flatMap((area) => { const concepts = found.get(area); return concepts ? [{ area, concepts, answers: total(concepts.flatMap(({ id }) => byConcept.get(id) ?? [])) }] : [] })
}

export function countStandings(concepts: readonly ConceptProgress[]): Record<Standing, number> {
  const counts = Object.fromEntries(standings.map((standing) => [standing, 0])) as Record<Standing, number>
  for (const { standing } of concepts) counts[standing]++
  return counts
}

/** Average chance of remembering, today, each concept that is mastered. */
export function retentionOf(concepts: readonly ConceptProgress[]): number | undefined {
  const known = concepts.flatMap((concept) => (isMastered(concept) && concept.recall !== undefined ? [concept.recall] : []))
  return known.length === 0 ? undefined : known.reduce((sum, value) => sum + value, 0) / known.length
}

const levelOf: Record<Exam, number> = { enem: levels.indexOf('enem'), fuvest: levels.indexOf('fuvest'), ita: levels.indexOf('ita') }
/** How many of the topics that matter for an exam, and have questions at its level, are mastered at that level. Never a score. */
export function readinessOf(state: State, graph: Graph, concepts: readonly ConceptProgress[]): { exam: Exam; ready: number; total: number }[] {
  const progress = new Map(concepts.map((concept) => [concept.id, concept]))
  return (['enem', 'fuvest', 'ita'] as const).filter((exam) => (state.targets[exam]?.weight ?? 0) > 0).map((exam) => {
    const relevant = [...graph.values()].filter(({ concept, levels: own }) => (concept.relevance[exam]?.value ?? 0) > 0 && (state.targets[exam]!.areas[concept.area] ?? 0) > 0 && own.some((level) => level >= levelOf[exam]))
    return { exam, ready: relevant.filter(({ concept }) => progress.get(concept.id)!.level >= levelOf[exam]).length, total: relevant.length }
  })
}
