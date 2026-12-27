import { createRandom, pick, seedFor, shuffle } from '../core/random.ts'
import type { Item, NumericAnswer, Param } from '../knowledge/content.ts'
import { evaluate, type Values } from './expression.ts'

/** One concrete version of a template. The same item and seed always give the same one. */
export interface Instance { values: Values; optionOrder: string[] }

export function choicesOf(param: Param): number[] {
  if ('in' in param) return param.in
  const count = Math.floor((param.to - param.from) / param.step + 1e-9)
  // Rounding removes binary leftovers such as 0.30000000000000004.
  return Array.from({ length: count + 1 }, (_, i) => Number((param.from + i * param.step).toPrecision(12)))
}

export function isAllowed(item: Item, params: Values): boolean {
  return item.where.every((condition) => evaluate(condition, params) !== 0)
}

export function withDerived(item: Item, params: Values): Values {
  const values: Record<string, number> = { ...params }
  for (const [name, derived] of Object.entries(item.let)) values[name] = evaluate(derived.value, values)
  return values
}

export function instantiate(item: Item, seed: number): Instance {
  const random = createRandom(seedFor(item.id, seed))
  const names = Object.keys(item.params)
  for (let attempt = 0; attempt < 1000; attempt++) {
    const params = Object.fromEntries(names.map((name) => [name, pick(choicesOf(item.params[name]!), random)]))
    if (isAllowed(item, params)) return { values: withDerived(item, params), optionOrder: item.type === 'choice' ? shuffle(item.options.map((option) => option.id), random) : [] }
  }
  throw new Error(`No allowed values for ${item.id}`)
}

/** Accepts the exact value, or its correct rounding to the requested number of decimals. */
export const toleranceOf = (answer: NumericAnswer): number => (answer.rounded ? 0.5 * 10 ** -answer.decimals : 0) + 1e-9
