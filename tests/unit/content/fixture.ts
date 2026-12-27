/** A small valid concept. Tests break one thing at a time. */
import { fingerprint, type RawContent } from '../../../tools/content/load.ts'

/* eslint-disable @typescript-eslint/no-explicit-any -- broken fixtures do not follow the types on purpose. */
export type Loose = Record<string, any>

export const numeric = (id: string, more: Loose = {}): Loose => ({ id, family: `f-${id}`, objective: 'o', level: 'enem', context: 'familiar', type: 'numeric', minutes: 2, params: { x: { in: [2, 3, 5] } }, answer: 'x + 1', bounds: [0, 10], wrong: [{ value: 'x - 1', misconception: 'm' }], ...more })
export const choice = (id: string, more: Loose = {}): Loose => ({ id, family: `f-${id}`, objective: 'o', level: 'enem', context: 'unfamiliar', type: 'choice', minutes: 2, options: [{ id: 'a', correct: true }, { id: 'b', misconception: 'm' }, { id: 'c' }, { id: 'd' }], ...more })

export const base = (): Loose => ({
  format: '1.0', id: 'mat.teste', area: 'matematica', license: 'CC-BY-SA-4.0', status: 'machine_checked', minutes: 5,
  objectives: ['o'], relevance: { enem: { value: 1, basis: 'editorial' } },
  explanations: [{ id: 'e', kind: 'intuition' }], examples: [{ id: 'x', level: 'enem' }], misconceptions: [{ id: 'm', repair: 'e' }],
  items: [numeric('soma'), choice('escolha')], sources: ['s'],
})
const text = (w: string[]): Loose => ({
  title: w[0], objectives: { o: w[1] }, explanations: { e: `${w[2]} \\(\\frac{1}{2} = [[0.5]]\\)` },
  examples: { x: { prompt: w[3], steps: [w[4], w[5]] } }, misconceptions: { m: w[6] },
  items: {
    soma: { prompt: `${w[7]} [[x]]`, hint: w[8], solution: `[[x]] ${w[9]}` },
    escolha: { prompt: w[10], solution: w[11], options: { a: w[12], b: w[13], c: w[14], d: w[15] } },
  },
})

/** `structure`, `pt` and `en` may be changed freely. The translation is stamped afterwards, unless it already has a stamp. */
export interface Draft { structure: Loose; pt: Loose; en: Loose; reviews: Loose; sources: Loose; official: RawContent['official']; file: string }
export const draft = (): Draft => ({
  structure: base(),
  pt: text(['Teste', 'Somar', 'Metade', 'Quanto é um mais um?', 'Some', 'Dois', 'Subtrai', 'Qual é o sucessor de', 'Conte', 'mais um', 'Que figura tem três lados?', 'Tem três lados', 'Triângulo', 'Quadrado', 'Círculo', 'Pentágono']),
  en: text(['Test', 'Add', 'Half', 'What is one plus one?', 'Add', 'Two', 'Subtracts', 'What comes after', 'Count', 'plus one', 'Which shape has three sides?', 'It has three sides', 'Triangle', 'Square', 'Circle', 'Pentagon']),
  reviews: {}, sources: { s: { title: 'T', author: 'A', url: 'https://example.org/', accessed: '2026-01-01' } }, official: [], file: 'concepts/matematica/mat.teste.yaml',
})
const entry = ({ file, structure, pt, en }: Draft): RawContent['concepts'][number] => ({ file, structure, texts: { 'pt-BR': pt, 'en-US': { matches: fingerprint(pt), ...en } } })
export const rawOf = (main: Draft, ...others: Draft[]): RawContent => ({ concepts: [main, ...others].map(entry), sources: main.sources, official: main.official, reviews: main.reviews })
