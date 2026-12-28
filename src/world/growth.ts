/** XP and achievements, computed from the log. The engine never reads any of this. */
import type { Activity, StudyEvent } from '../core/events.ts'
import { day } from '../core/time.ts'
import { config } from '../engine/config.ts'
import { replay } from '../engine/state.ts'
import { areas, levels, type Area } from '../knowledge/content.ts'
import type { Graph } from '../knowledge/graph.ts'
import { world } from './config.ts'

/** When something was achieved, and the answer that achieved it. `level` is an index of `levels`. */
export interface Evidence { at: number; concept: string; level: number }
/** `known` marks knowledge that needed no lesson here. */
export interface Gain extends Evidence { kind: 'mastered' | 'retained' | 'unfamiliar'; xp: number; known: boolean }
/**
 * `first-mastered`, `first-unfamiliar`, `solved-fuvest`, `solved-ita`, `mastered-<count>`, `remembered-<count>`,
 * `stage-<number>` and `region-<area>-<stage>`.
 */
export type Achievements = Record<string, Evidence>
export interface Growth { xp: number; gains: Gain[]; achievements: Achievements }

const enem = levels.indexOf('enem')

export function growthOf(events: readonly StudyEvent[], graph: Graph): Growth {
  const gains: Gain[] = [], achievements: Achievements = {}
  const reached = new Map<string, { mastered: number; retained: number; unfamiliar: Set<number> }>()
  const masteredIn: Partial<Record<Area, number>> = {}, solid = new Set<string>(), remembered = new Set<string>()
  let steps = 0, current: Activity | undefined, hinted = false, answeredAt = 0

  replay(events, graph, config, undefined, (state, event) => {
    if (event.type === 'activity_presented') { current = event.activity; hinted = false; answeredAt = state.concepts[current.concept]?.answeredAt ?? 0; return }
    if (event.type === 'hint_used') { hinted = true; return }
    if (event.type !== 'answer_submitted' || !current) return
    const { concept } = current, node = graph.get(concept), item = node?.concept.items.find(({ id }) => id === current!.item), after = state.concepts[concept]
    current = undefined
    if (!node || !item || !after) return
    const { at } = event, { area, minutes } = node.concept, asked = levels.indexOf(item.level), unaided = event.correct && !hinted, known = Object.keys(after.lessons).length === 0
    const achieve = (id: string, level = asked) => { achievements[id] ??= { at, concept, level } }
    const gain = (kind: Gain['kind'], level: number, xp: number) => { gains.push({ kind, at, concept, level, known, xp: Math.round(xp) }) }
    const worth = (level: number) => world.xp.perMinute * minutes * world.xp.levelFactor[level]!

    let before = reached.get(concept)
    if (!before) reached.set(concept, before = { mastered: -1, retained: -1, unfamiliar: new Set() })
    // Losing a level removes its proofs from the state, so what was rewarded is remembered here. Below what was mastered, nothing is new.
    for (const { level, unfamiliar } of after.successes) if (unfamiliar && level > before.mastered && !before.unfamiliar.has(level)) {
      before.unfamiliar.add(level)
      gain('unfamiliar', level, world.xp.unfamiliar)
      achieve('first-unfamiliar', level)
    }
    for (const level of node.levels) if (level > before.mastered && level <= after.verified) {
      gain('mastered', level, worth(level))
      achieve('first-mastered', level)
      const inArea = masteredIn[area] = (masteredIn[area] ?? 0) + 1
      steps++
      world.stages.forEach((needed, i) => { if (steps >= needed) achieve(`stage-${i + 2}`, level) })
      world.regionStages.forEach((needed, i) => { if (inArea >= needed) achieve(`region-${area}-${i + 2}`, level) })
      if (level >= enem) { solid.add(concept); if (world.mastered.includes(solid.size)) achieve(`mastered-${solid.size}`, level) }
    }
    for (const level of node.levels) if (level > before.retained && level <= after.retained) gain('retained', level, world.xp.retained * worth(level))
    before.mastered = Math.max(before.mastered, after.verified)
    before.retained = Math.max(before.retained, after.retained)

    // Only what the app checked itself.
    if (unaided && !event.self && (item.level === 'fuvest' || item.level === 'ita')) achieve(`solved-${item.level}`)
    if (unaided && answeredAt > 0 && at - answeredAt >= world.rememberedDays * day) { remembered.add(concept); if (world.remembered.includes(remembered.size)) achieve(`remembered-${remembered.size}`) }
  })
  return { xp: gains.reduce((sum, { xp }) => sum + xp, 0), gains, achievements }
}

/** Stages go from 1, an open meadow, to 6. They follow from achievements, which are never taken back, so nothing here ever withers. */
export interface World { stage: number; regions: Record<Area, number> }
export function worldOf(achievements: Achievements): World {
  const highest = (prefix: string, count: number) => { for (let stage = count + 1; stage > 1; stage--) if (achievements[`${prefix}-${stage}`]) return stage; return 1 }
  return { stage: highest('stage', world.stages.length), regions: Object.fromEntries(areas.map((area) => [area, highest(`region-${area}`, world.regionStages.length)])) as Record<Area, number> }
}

/** `level` counts from 0. `next` is where the next one starts, if there is one. */
export function levelOf(xp: number): { level: number; from: number; next: number | undefined } {
  const level = world.levels.findLastIndex((start) => xp >= start)
  return { level, from: world.levels[level]!, next: world.levels[level + 1] }
}

/** For values that come from storage or from a file. */
export function isEvidence(value: unknown): value is Evidence {
  if (typeof value !== 'object' || value === null) return false
  const { at, concept, level } = value as Record<string, unknown>
  return typeof at === 'number' && Number.isFinite(at) && typeof concept === 'string' && typeof level === 'number' && level in levels
}
