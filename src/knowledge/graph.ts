import { seedFor } from '../core/random.ts'
import { levels, type Concept, type ConceptStructure, type Item } from './content.ts'

/** What the engine needs to know about a concept: its logic, never its text. */
export type ConceptLogic = Pick<ConceptStructure, 'id' | 'area' | 'minutes' | 'prerequisites' | 'relevance' | 'explanations' | 'examples' | 'misconceptions'> & { items: Item[] }

export interface Node {
  concept: ConceptLogic
  /** A number that identifies the concept, for seeded choices. */
  seed: number
  /** Indexes in `levels` for which this concept has items, in order. */
  levels: number[]
  itemsAt: Map<number, Item[]>
  prerequisites: { id: string; level: number }[]
  /** Concepts that need this one, and the level they need. */
  unlocks: { id: string; level: number }[]
}
/** Always in order of id, so that results never depend on the order of the files. */
export type Graph = ReadonlyMap<string, Node>

/** Students only see content that somebody other than its author has checked. */
export const isPublished = (concept: Pick<Concept, 'status'>): boolean => concept.status === 'cross_checked' || concept.status === 'human_reviewed'

export function buildGraph(concepts: readonly ConceptLogic[]): Graph {
  const graph = new Map<string, Node>()
  for (const concept of [...concepts].sort((a, b) => (a.id < b.id ? -1 : 1))) {
    const itemsAt = new Map<number, Item[]>()
    for (const item of concept.items) {
      const level = levels.indexOf(item.level)
      itemsAt.set(level, [...(itemsAt.get(level) ?? []), item])
    }
    graph.set(concept.id, { concept, seed: seedFor(concept.id, 0), itemsAt, levels: [...itemsAt.keys()].sort((a, b) => a - b), prerequisites: [], unlocks: [] })
  }
  for (const [id, node] of graph) {
    for (const prerequisite of node.concept.prerequisites) {
      const level = levels.indexOf(prerequisite.level)
      const needed = graph.get(prerequisite.id)
      // A prerequisite that is not published yet cannot be studied, so it must not block.
      if (!needed) continue
      node.prerequisites.push({ id: prerequisite.id, level })
      needed.unlocks.push({ id, level })
    }
  }
  return graph
}
