import type { Content, Lesson } from '../app/content.ts'

export type Formula = typeof import('./formula.ts').formula
export interface Ready extends Lesson { formula: Formula }

const ready = new WeakMap<Promise<Lesson>, Promise<Ready>>()

/** The text of a concept, together with what draws its formulas. The same promise every time, for `use`. */
export function prepare(content: Content, concept: string): Promise<Ready> {
  const lesson = content.lesson(concept)
  let promise = ready.get(lesson)
  if (!promise) {
    ready.set(lesson, promise = Promise.all([lesson, import('./formula.ts')]).then(([found, { formula }]) => ({ ...found, formula })))
    promise.catch(() => {})
  }
  return promise
}
