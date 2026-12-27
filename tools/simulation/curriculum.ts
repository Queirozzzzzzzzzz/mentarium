/** An invented curriculum of realistic size. It has no text: only the structure the engine works with. */
import { createRandom, seedFor } from '../../src/core/random.ts'
import type { Area, Item, Level } from '../../src/knowledge/content.ts'
import { buildGraph, type ConceptLogic, type Graph } from '../../src/knowledge/graph.ts'

/** Concepts per area, and the highest level each area reaches. */
const plan: [Area, number, Level[]][] = [
  ['matematica', 60, ['foundation', 'enem', 'enem_advanced', 'fuvest', 'ita']], ['fisica', 40, ['foundation', 'enem', 'enem_advanced', 'fuvest', 'ita']], ['quimica', 40, ['foundation', 'enem', 'enem_advanced', 'fuvest', 'ita']],
  ['biologia', 35, ['foundation', 'enem', 'enem_advanced', 'fuvest']], ['historia', 30, ['foundation', 'enem', 'enem_advanced']], ['geografia', 25, ['foundation', 'enem', 'enem_advanced']],
  ['filosofia', 10, ['enem']], ['sociologia', 10, ['enem']], ['portugues', 25, ['foundation', 'enem', 'enem_advanced', 'fuvest']], ['literatura', 10, ['enem', 'fuvest']], ['ingles', 10, ['foundation', 'enem']], ['redacao', 5, ['enem', 'enem_advanced']],
]
const usualMinutes: Record<Level, number> = { foundation: 1.5, enem: 2.5, enem_advanced: 3.5, fuvest: 5, ita: 7 }

function makeConcept(area: Area, index: number, count: number, reach: Level[]): ConceptLogic {
  const id = `${area}.${String(index).padStart(3, '0')}`, random = createRandom(seedFor(id, 0))
  // Every concept is asked in ENEM. Foundations are rarer near the end of an area, and advanced levels near the start.
  const own = reach.filter((level) => level === 'enem' || (level === 'foundation' ? random() < 0.8 - 0.5 * index / count : random() < 0.75))
  const items = own.flatMap((level) => ['a', 'b', 'c'].map((letter, i): Item => {
    const base = { id: `${level}-${letter}`, family: `f-${level}-${letter}`, objective: 'o', level, context: i === 1 ? 'unfamiliar' as const : 'familiar' as const, params: {}, let: {}, where: [], uses: [], minutes: usualMinutes[level] } satisfies Partial<Item>
    if (area === 'redacao') return i === 2 && level === 'enem_advanced' ? { ...base, type: 'essay', rubric: ['r'], minutes: 50 } : { ...base, type: 'open', rubric: ['r'], minutes: 8 }
    if (random() < (['matematica', 'fisica', 'quimica'].includes(area) ? 0.6 : 0)) return { ...base, params: { x: { from: 1, to: 50, step: 1, format: 'number' } }, type: 'numeric', answer: 'x', decimals: 0, rounded: false, bounds: [0, 50], wrong: [{ value: '0', misconception: 'm' }] }
    return { ...base, type: 'choice', options: ['a', 'b', 'c', 'd'].map((option, j) => ({ id: option, correct: j === 0, format: 'number', misconception: j === 1 ? 'm' : undefined })) }
  }))
  const prerequisites = index === 0 ? [] : [...new Set([Math.floor(random() * index), ...(random() < 0.4 ? [Math.floor(random() * index)] : [])])]
  return {
    id, area, minutes: 8 + Math.floor(random() * 8), items,
    prerequisites: prerequisites.map((i) => ({ id: `${area}.${String(i).padStart(3, '0')}`, level: 'enem' })),
    relevance: { enem: { value: 0.3 + 0.7 * random(), basis: 'editorial' }, fuvest: { value: 0.3 + 0.7 * random(), basis: 'editorial' }, ...(['matematica', 'fisica', 'quimica', 'portugues', 'ingles', 'redacao'].includes(area) ? { ita: { value: 0.3 + 0.7 * random(), basis: 'editorial' } } : {}) },
    explanations: [{ id: 'intuition', kind: 'intuition' }, { id: 'precise', kind: 'precise' }, { id: 'other', kind: 'alternative' }],
    examples: own.slice(0, 2).map((level) => ({ id: `ex-${level}`, level })), misconceptions: [{ id: 'm', repair: 'precise' }],
  }
}

export const syntheticConcepts = (): ConceptLogic[] => plan.flatMap(([area, count, reach]) => Array.from({ length: count }, (_, i) => makeConcept(area, i, count, reach)))
export const syntheticCurriculum = (): Graph => buildGraph(syntheticConcepts())
