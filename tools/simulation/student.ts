/**
 * Students with a hidden ability. The engine never sees anything here except answers and times.
 * The model differs on purpose from the engine's: ability fades with time, items vary in difficulty,
 * and a missing prerequisite hurts everything built on it.
 */
import { exp } from '../../src/core/exact.ts'
import { createRandom, seedFor } from '../../src/core/random.ts'
import { day } from '../../src/core/time.ts'
import { config } from '../../src/engine/config.ts'
import { levels, type Area, type Item } from '../../src/knowledge/content.ts'
import type { Graph } from '../../src/knowledge/graph.ts'

export interface Traits {
  name: string
  /** Ability at the start, by area. */
  ability: (area: Area, id: string) => number
  learning?: (dayNumber: number) => number
  forgetting?: number
  /** Multiplies the chance of guessing a multiple-choice question. */
  luck?: number
  speed?: number
  attends?: (dayNumber: number) => boolean
  /** What each new reading of the same text teaches, compared with the one before. 1 when not given: as much every time. */
  rereading?: number
}
interface Skill { ability: number; stability: number; at: number; /** Before studying here. */ start: number }
/** Share remembered after some days. Stability is the number of days until it falls to 0.9. */
const remembered = (days: number, stability: number) => 1 / Math.sqrt(1 + days / (4.26 * stability))
const fading = 2.5

const logistic = (x: number) => 1 / (1 + exp(-x))
export const sufficientMargin = Math.log(4) / 1.7

export class Student {
  private skills = new Map<string, Skill>()
  private read = new Map<string, number>()
  private random: () => number
  readonly traits: Traits
  private graph: Graph
  private start: number
  constructor(traits: Traits, graph: Graph, start: number, seed: number) {
    this.traits = traits; this.graph = graph; this.start = start
    this.random = createRandom(seedFor(traits.name, seed))
    for (const [id, { concept }] of graph) {
      const own = createRandom(seedFor(`${traits.name}/${id}`, seed))
      const ability = traits.ability(concept.area, id) + 1.2 * (own() + own() + own() - 1.5)
      this.skills.set(id, { ability, stability: this.old, at: start, start: ability })
    }
  }
  /** What was known at the start was learned long ago, and fades slowly. */
  private get old(): number { return 120 / (this.traits.forgetting ?? 1) }
  recall(id: string, at: number): number { const skill = this.skills.get(id)!; return remembered((at - skill.at) / day, skill.stability) }
  /** Ability at this moment. What was learned here can be lost, down to what would remain without studying. */
  ability(id: string, at: number): number {
    const skill = this.skills.get(id)!, untouched = skill.start - fading * (1 - remembered((at - this.start) / day, this.old))
    return Math.max(untouched, skill.ability - fading * (1 - this.recall(id, at)))
  }
  isSufficient(id: string, level: number, at: number): boolean { return this.ability(id, at) >= config.difficulty[level]! + sufficientMargin }
  private missing(id: string, at: number): number { return this.graph.get(id)!.prerequisites.filter((needed) => !this.isSufficient(needed.id, needed.level, at)).length }
  private get rate(): number { return this.traits.learning?.(0) ?? 1 }

  private grow(id: string, at: number, amount: number, level: number) {
    const skill = this.skills.get(id)!, recalled = this.recall(id, at), now = this.ability(id, at)
    const rate = this.traits.learning ? this.traits.learning(Math.floor((at - this.start) / day)) : this.rate
    // Learning is slower without the prerequisites. Material far below or far above the student teaches little.
    const room = config.difficulty[level]! + sufficientMargin + 0.7 - now, reach = now - (config.difficulty[level]! - 2.2)
    const gain = amount * rate * (this.missing(id, at) ? 0.3 : 1) * Math.min(1, Math.max(0.03, room / 1.2)) * Math.min(1, Math.max(0.15, reach / 1.2))
    const spacing = 1 + 1.6 * (1 - recalled) * 5
    // New learning is fragile. Refreshing what was already known is not.
    const first = skill.at === this.start, known = this.isSufficient(id, level, at)
    this.skills.set(id, { ability: now + gain + (skill.ability - now) * 0.7, stability: Math.min(400, first ? (known ? skill.stability * recalled : 4 / (this.traits.forgetting ?? 1)) : skill.stability * spacing), at, start: skill.start })
  }
  study(id: string, at: number, kind: 'explanation' | 'example', level: number, part: string): number {
    const text = `${id}/${part}`, times = this.read.get(text) ?? 0
    this.read.set(text, times + 1)
    this.grow(id, at, (kind === 'explanation' ? 0.45 : 0.4) * (this.traits.rereading ?? 1) ** times, level)
    return config.time[kind] * 60_000 * (this.traits.speed ?? 1) * (0.7 + 0.6 * this.random())
  }
  answer(id: string, item: Item, at: number): { correct: boolean; hint: boolean; misconception: boolean; ms: number } {
    const level = levels.indexOf(item.level), own = createRandom(seedFor(`${id}/${item.id}`, 7))
    const difficulty = config.difficulty[level]! + 0.5 * (own() + own() - 1) + (item.context === 'unfamiliar' ? 0.15 : 0)
    const ability = this.ability(id, at) - 0.6 * this.missing(id, at)
    const known = logistic(1.7 * (ability - difficulty))
    const hint = known < 0.5 && this.random() < 0.3
    const guess = item.type === 'choice' ? Math.min(0.9, (this.traits.luck ?? 1) / item.options.length) : 0.02
    const correct = this.random() < guess + (1 - guess) * logistic(1.7 * (ability + (hint ? 0.5 : 0) - difficulty))
    // Practice teaches at least as much per minute as reading, most of all when a mistake is explained.
    this.grow(id, at, correct ? 0.2 : 0.35, level)
    return { correct, hint, misconception: !correct && this.random() < 0.5, ms: item.minutes * 60_000 * (this.traits.speed ?? 1) * (0.6 + 0.8 * this.random()) }
  }
  /** How well the student would do over the curriculum, weighted by the value of each level. */
  knowledge(values: ReadonlyMap<string, number[]>, at: number): number {
    let sum = 0
    for (const [id, value] of values) value.forEach((part, level) => { if (part > 0) sum += part * logistic(1.7 * (this.ability(id, at) - config.difficulty[level]!)) })
    return sum
  }
}

const by = (groups: Partial<Record<Area, number>>, rest: number) => (area: Area) => groups[area] ?? rest
const humanities = { historia: -1.8, geografia: -1.8, filosofia: -1.8, sociologia: -1.8 }
export const students = {
  beginner: { name: 'beginner', ability: () => -2.6 },
  strongMaths: { name: 'strongMaths', ability: by({ ...humanities, matematica: 2.1 }, -0.6) },
  nearlyReady: { name: 'nearlyReady', ability: () => 1.2 },
  poorRetention: { name: 'poorRetention', ability: () => 0.6, forgetting: 12 },
  irregular: { name: 'irregular', ability: () => -0.6, attends: (n) => n % 30 < 16 && n % 3 !== 2 },
  changingSpeed: { name: 'changingSpeed', ability: () => -0.9, learning: (n) => (n < 60 ? 1 : n < 120 ? 0.35 : 1.5) },
  luckyGuesser: { name: 'luckyGuesser', ability: () => -2.4, luck: 1.6, learning: () => 0.4 },
  missingPrerequisite: { name: 'missingPrerequisite', ability: (_area, id) => (id === 'matematica.000' ? -2.4 : 0.7) },
} satisfies Record<string, Traits>
export type StudentName = keyof typeof students
