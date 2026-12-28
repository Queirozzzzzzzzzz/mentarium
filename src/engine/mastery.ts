/** Ability as a probability distribution on a fixed grid, updated by Bayes' rule. */
import { exp, ln } from '../core/exact.ts'
import type { Item } from '../knowledge/content.ts'
import type { Config } from './config.ts'

const size = 41, low = -4, step = 0.2
export const ability = (index: number): number => low + index * step
const logistic = (x: number) => 1 / (1 + exp(-x))
const square = (x: number) => x * x

const normal = (list: number[]): number[] => { const sum = list.reduce((a, b) => a + b, 0); return list.map((value) => value / sum) }
export const bell = (mean: number, spread: number): number[] => normal(Array.from({ length: size }, (_, i) => exp(-0.5 * square((ability(i) - mean) / spread))))
export const meanOf = (belief: readonly number[]): number => belief.reduce((sum, p, i) => sum + p * ability(i), 0)

export const varianceOf = (belief: readonly number[], around: number): number => belief.reduce((sum, p, i) => sum + p * square(ability(i) - around), 0)

export const guessOf = (item: Item, config: Config): number => item.type === 'choice' ? config.guess.choice / item.options.length : config.guess[item.type]
export const successAt = (theta: number, difficulty: number, guess: number, config: Config): number => guess + (1 - guess) * logistic(config.discrimination * (theta - difficulty))

/** Chance of success at each point of the grid. The same few lists are needed all the time, so they are kept. */
const tables = new WeakMap<Config, Map<number, number[]>>()
function successes(level: number, guess: number, config: Config): number[] {
  let known = tables.get(config)
  if (!known) tables.set(config, known = new Map())
  const key = level + guess / 2
  let list = known.get(key)
  if (!list) known.set(key, list = Array.from({ length: size }, (_, i) => successAt(ability(i), config.difficulty[level]!, guess, config)))
  return list
}

export function expectedSuccess(belief: readonly number[], level: number, guess: number, config: Config): number {
  const success = successes(level, guess, config)
  return belief.reduce((sum, p, i) => sum + p * success[i]!, 0)
}

/** `weight` below 1 makes an answer count as partial evidence. */
export function learnFrom(belief: readonly number[], correct: boolean, level: number, guess: number, weight: number, config: Config): number[] {
  const success = successes(level, guess, config)
  return normal(belief.map((p, i) => {
    const likelihood = correct ? success[i]! : 1 - success[i]!
    return p * (weight === 1 ? likelihood : exp(weight * ln(likelihood)))
  }))
}

/** With some chance, ability moved by `distance`. This also widens the belief. */
export function shift(belief: readonly number[], chance: number, distance: number): number[] {
  const steps = Math.trunc(Math.abs(distance) / step + 1e-9) * Math.sign(distance)
  const moved = belief.map(() => 0)
  belief.forEach((p, i) => { moved[Math.min(size - 1, Math.max(0, i + steps))]! += p })
  return belief.map((p, i) => (1 - chance) * p + chance * moved[i]!)
}

/** For each level, the probability that ability is sufficient for it. */
export function sureness(belief: readonly number[], config: Config): number[] {
  const margin = ln(config.sufficientSuccess / (1 - config.sufficientSuccess)) / config.discrimination
  return config.difficulty.map((difficulty) => {
    // Each grid point stands for the interval around it.
    const from = (difficulty + margin - low) / step
    return belief.reduce((sum, p, i) => sum + p * Math.min(1, Math.max(0, i + 0.5 - from)), 0)
  })
}
