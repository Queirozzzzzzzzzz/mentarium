/**
 * What the student is preparing for. Weights follow docs/CURRICULUM.md where a rule is published
 * (ENEM-USP and ITA). The split inside an ENEM test, and all of Fuvest, are editorial estimates.
 */
import type { Area } from '../knowledge/content.ts'

export type Exam = 'enem' | 'fuvest' | 'ita'
export interface Target { weight: number; /** Milliseconds since 1970. */ date?: number; areas: Partial<Record<Area, number>> }
export type Targets = Partial<Record<Exam, Target>>

export const defaultTargets: Targets = {
  enem: {
    weight: 0.5,
    areas: { matematica: 3, redacao: 2, fisica: 0.67, quimica: 0.67, biologia: 0.66, portugues: 1.1, literatura: 0.5, ingles: 0.4, historia: 0.33, geografia: 0.33, filosofia: 0.17, sociologia: 0.17 },
  },
  fuvest: {
    weight: 0.25,
    areas: { matematica: 3.5, portugues: 1.2, literatura: 0.8, redacao: 1.5, fisica: 0.7, quimica: 0.7, biologia: 0.7, historia: 0.7, geografia: 0.7, ingles: 0.5, filosofia: 0.1, sociologia: 0.1 },
  },
  ita: { weight: 0.25, areas: { matematica: 2.67, fisica: 2.67, quimica: 2.67, portugues: 1.2, redacao: 0.8, ingles: 0.2 } },
}
