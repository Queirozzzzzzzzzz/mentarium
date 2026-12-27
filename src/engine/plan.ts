/** Chooses the next activity, and says why. Pure: the same state, content, time and configuration give the same choice. */
import type { Activity } from '../core/events.ts'
import { exp, ln } from '../core/exact.ts'
import { createRandom, seedFor } from '../core/random.ts'
import { day, minute, studyDay } from '../core/time.ts'
import type { Exam, Target } from '../exams/targets.ts'
import { levels, type Item } from '../knowledge/content.ts'
import type { Graph, Node } from '../knowledge/graph.ts'
import { config as defaults, type Config } from './config.ts'
import { expectedSuccess, guessOf } from './mastery.ts'
import { recall } from './memory.ts'
import { activeToday, evidenceOf, freshConcept, isDeep, priorFor, type ConceptState, type State } from './state.ts'

export const reasons = ['first-check', 'confirm', 'explain', 'repair-misconception', 'new-strategy', 'show-example', 'practise', 'try-again', 'advance', 'review', 'follow-up', 'check-prerequisite', 'sample-area'] as const
export type Reason = (typeof reasons)[number]
export type Plan = { activity: Activity & { why: Reason }; score: number } | { end: 'daily-limit' | 'nothing-worth-it' }

const odds = (p: number) => ln(Math.max(p, 0.02) / (1 - Math.min(p, 0.98)))

interface Candidate { node: Node; activity: Omit<Activity, 'terms' | 'why'> & { why: Reason }; terms: Activity['terms']; score: number }

/** How much each exam matters now. It grows as a date approaches, and ends when it passes. */
function examWeights(state: State, now: number, config: Config): [Exam, Target, number][] {
  const list = (Object.entries(state.targets) as [Exam, Target][]).map(([exam, target]): [Exam, Target, number] => {
    if (target.date === undefined) return [exam, target, target.weight]
    const days = (target.date - now) / day
    return [exam, target, days < 0 ? 0 : target.weight * (1 + (config.examRamp.peak - 1) * Math.max(0, 1 - days / config.examRamp.days))]
  })
  const total = list.reduce((sum, [, , weight]) => sum + weight, 0)
  return total === 0 ? [] : list.map(([exam, target, weight]) => [exam, target, weight / total])
}

/** The value of each level of each concept. An average concept is worth 1 in total. */
export function valuesOf(state: State, graph: Graph, now: number, config: Config): Map<string, number[]> {
  const values = new Map([...graph.keys()].map((id) => [id, levels.map(() => 0)]))
  for (const [exam, target, weight] of examWeights(state, now, config)) {
    const areaTotal: Record<string, number> = {}
    for (const { concept } of graph.values()) areaTotal[concept.area] = (areaTotal[concept.area] ?? 0) + (concept.relevance[exam]?.value ?? 0)
    const covered = Object.entries(target.areas).reduce((sum, [area, value]) => sum + (areaTotal[area] ? value : 0), 0)
    if (covered === 0) continue
    for (const [id, node] of graph) {
      const relevance = node.concept.relevance[exam]?.value ?? 0, area = target.areas[node.concept.area] ?? 0
      if (relevance === 0 || area === 0) continue
      const share = weight * (area / covered) * (relevance / areaTotal[node.concept.area]!) * graph.size
      // A level without items adds its value to the next one that has them.
      let carried = 0
      levels.forEach((_, level) => {
        carried += config.levelValue[exam][level]!
        if (node.levels.includes(level)) { values.get(id)![level]! += share * carried; carried = 0 }
      })
      // What lies above the hardest level of a concept is already covered by it.
      values.get(id)![node.levels.at(-1)!]! += share * carried
    }
  }
  return values
}

/** Values change once a day at most, so the last ones are kept. This only saves time: the result is the same. */
let kept: { graph: Graph; targets: State['targets']; config: Config; today: number; values: Map<string, number[]> } | undefined
function valuesToday(state: State, graph: Graph, today: number, config: Config): Map<string, number[]> {
  if (kept?.graph !== graph || kept.targets !== state.targets || kept.config !== config || kept.today !== today) {
    kept = { graph, targets: state.targets, config, today, values: valuesOf(state, graph, today * day, config) }
  }
  return kept.values
}

export function planNext(state: State, graph: Graph, now: number, config: Config = defaults): Plan {
  const { score: weights, time, reviews, teaching } = config
  const remaining = Math.min(state.dailyMinutes, time.dailyMinutes) * minute - activeToday(state, now, config)
  if (remaining < time.smallestMinutes * minute) return { end: 'daily-limit' }

  const today = studyDay(now, state.utcOffsetMinutes, time.startsAtHour)
  const values = valuesToday(state, graph, today, config)
  const priors = new Map<string, ConceptState>()
  const conceptOf = (node: Node): ConceptState => {
    const known = state.concepts[node.concept.id]
    if (known) return known
    const { area } = node.concept
    if (!priors.has(area)) priors.set(area, freshConcept(priorFor(area, state, graph, config), config))
    return priors.get(area)!
  }

  const week = state.days.filter((entry) => entry.day > today - 7)
  const total = week.reduce((sum, { ms }) => sum + ms, 0)
  const share = week.reduce((sum, { reviewMs }) => sum + reviewMs, 0) / Math.max(total, state.dailyMinutes * minute)
  const reviewPressure = exp(-reviews.sharePenalty * Math.max(0, share - reviews.share))
  const deepAllowed = state.lastDeepSession === state.sessions || state.sessions - state.lastDeepSession >= time.deepEvery
  const lastOne = state.recent.at(-1)
  const lastAnswers = state.recent.filter(({ correct }) => correct !== undefined).slice(-weights.tiredAfter)
  const tired = lastAnswers.length === weights.tiredAfter && lastAnswers.every(({ correct }) => !correct)
  const sameArea = state.recent.slice(-weights.sameAreaAfter)
  const tiredOfArea = sameArea.length === weights.sameAreaAfter && sameArea.every(({ area }) => area === lastOne?.area) ? lastOne?.area : undefined

  const candidates: Candidate[] = []
  const propose = (node: Node, activity: Candidate['activity'], minutes: number, whole: number, gains: Partial<Activity['terms']>, factor: number) => {
    // Only what fits, with a margin for a slow day.
    if (minutes * state.pace * time.safety * minute > remaining) return
    const terms = { exam: 0, retention: 0, information: 0, depth: 0, ...gains, minutes: whole, fit: 1 }
    const following = lastOne?.concept === activity.concept || (activity.onBehalfOf !== undefined && lastOne?.concept === activity.onBehalfOf)
    if (following && ['explain', 'repair-misconception', 'new-strategy', 'show-example', 'practise', 'try-again', 'follow-up', 'check-prerequisite', 'confirm'].includes(activity.why)) terms.fit *= weights.continueConcept
    if (node.concept.area === tiredOfArea) terms.fit *= weights.sameArea
    if (tired && activity.kind !== 'review') terms.fit *= weights.tired
    terms.fit *= factor
    candidates.push({ node, activity, terms, score: (terms.exam + terms.retention + terms.information + terms.depth) / whole * terms.fit })
  }
  const withItem = (node: Node, item: Item) => ({ concept: node.concept.id, level: item.level, item: item.id, seed: seedFor(`${node.concept.id}/${item.id}`, state.concepts[node.concept.id]?.seen[item.id]?.times ?? 0) % 1_000_000 })
  const pickItem = (node: Node, known: ConceptState, allowed: number[], purpose: 'learn' | 'prove' | 'review') => {
    const random = createRandom(node.seed ^ Math.imul(state.presented, 0x9e3779b1))
    let best: Item | undefined, bestScore = -Infinity
    for (const level of allowed) for (const item of node.itemsAt.get(level) ?? []) {
      if (isDeep(item, config) && !deepAllowed) continue
      if (item.minutes * state.pace * time.safety * minute > remaining) continue
      const evidence = evidenceOf(known, node, item, now, config)
      if (purpose !== 'review' && evidence < config.evidence.useful) continue
      const last = known.seen[item.id], ago = last ? (now - last.at) / day : Infinity
      const proofs = known.successes.filter((success) => success.level >= level)
      const proven = proofs.some((success) => success.family === item.family)
      // Once ability is clear, only a question that adds missing proof is worth asking.
      const missing = (!proven && proofs.length < config.mastery.families) || (item.context === 'unfamiliar' && !proofs.some((success) => success.unfamiliar))
      if (purpose !== 'review' && !missing && known.sure[level]! >= config.mastery.reach) continue
      let score = random() * 0.1 + (proven ? 0 : 2) + (guessOf(item, config) < 0.1 ? 0.5 : 0) + 3 * evidence
      if (item.context === 'unfamiliar') score += purpose === 'learn' ? -1 : purpose === 'prove' && !known.successes.some((success) => success.unfamiliar && success.level >= level) ? 1 : 0
      if (purpose === 'review') score += level * 0.8 + Math.min(1, ago / 60)
      if (score > bestScore) { best = item; bestScore = score }
    }
    return best
  }

  const overdue = (node: Node) => now - (state.areaAt[node.concept.area] ?? (state.startedAt || now)) >= time.sampleAreaDays * day
  // A prerequisite that is probably known does not block. What is built on it confirms or denies it.
  const isMet = ({ id, level }: { id: string; level: number }) => (state.concepts[id]?.mastered ?? -1) >= level || conceptOf(graph.get(id)!).sure[level]! >= config.mastery.ready

  for (const [id, node] of graph) {
    const value = values.get(id)!
    if (value.every((part) => part === 0)) continue
    const known = conceptOf(node)
    const { mastered } = known

    // Keeping what is known.
    if (mastered >= 0 && known.memory) {
      const remembered = recall(known.memory, now)
      const followUp = known.pending !== 'none' && known.pendingLevel <= mastered
      if (followUp || remembered <= reviews.targetRecall || overdue(node)) {
        const item = pickItem(node, known, node.levels.filter((level) => level <= mastered), 'review')
        const kept = value.slice(0, mastered + 1).reduce((sum, part) => sum + part, 0)
        const lost = Math.max(followUp ? 0.3 : 0.02, 1 - remembered)
        const why = followUp ? 'follow-up' : remembered <= reviews.targetRecall ? 'review' : 'sample-area'
        if (item) propose(node, { kind: 'review', ...withItem(node, item), why }, item.minutes, item.minutes, { retention: weights.retention * kept * lost }, reviewPressure)
      }
      if (followUp) continue
    }

    // Learning more. Work moves up as soon as a level is probably sufficient: harder questions also prove the easier ones.
    const above = node.levels.filter((candidate) => candidate > mastered)
    if (above.length === 0 || now < known.restUntil) continue
    if (!node.prerequisites.every(isMet)) continue
    // After a lesson, its own level comes first, until a right answer shows that it worked.
    const untested = (candidate: number) => candidate === known.taughtLevel && !known.successes.some((success) => success.level >= candidate)
    const level = above.find((candidate) => known.sure[candidate]! < config.mastery.ready || untested(candidate)) ?? above.at(-1)!
    if (value[level] === 0 && value.slice(level).every((part) => part === 0)) continue

    const sure = known.sure[level]!
    const higher = value.slice(level + 1).reduce((sum, part) => sum + part, 0)
    const unlocked = node.unlocks.reduce((sum, { id: other, level: needed }) => {
      if (needed > level || mastered >= needed) return sum
      const waiting = graph.get(other)!.prerequisites.filter((prerequisite) => !isMet(prerequisite)).length
      return sum + values.get(other)!.reduce((all, part) => all + part, 0) / Math.max(1, waiting)
    }, 0)
    const worth = value[level]!
    const gains = { exam: worth * (1 - sure), information: weights.information * 4 * sure * (1 - sure) * worth, depth: weights.unlock * unlocked + weights.nextLevels * higher }

    const proofs = known.successes.filter((success) => success.level >= level)
    const items = node.itemsAt.get(level)!, itemMinutes = items.reduce((sum, { minutes }) => sum + minutes, 0) / items.length
    // Questions still needed: to complete the proof, and to become sure enough.
    const missing = Math.max(1, config.mastery.families - proofs.length, (odds(config.mastery.reach) - odds(sure)) / config.evidence.oddsPerAnswer)
    const whole = node.concept.minutes * (1 - sure) + missing * itemMinutes
    const lesson = lessonFor(known, node, level, config)

    if (lesson === 'prerequisite') {
      const confidence = (needed: { level: number; state: ConceptState }) => needed.state.sure[needed.level]! * (needed.state.memory ? recall(needed.state.memory, now) : 1)
      const doubted = node.prerequisites.map((prerequisite) => ({ ...prerequisite, state: conceptOf(graph.get(prerequisite.id)!) }))
        .sort((a, b) => confidence(a) - confidence(b))[0]!
      const needed = graph.get(doubted.id)!
      const item = pickItem(needed, doubted.state, needed.levels.filter((candidate) => candidate <= doubted.level), 'review')
      if (item) { propose(needed, { kind: 'probe', ...withItem(needed, item), onBehalfOf: id, why: 'check-prerequisite' }, item.minutes, whole, gains, 1); continue }
    }
    if (typeof lesson === 'object') {
      const minutes = lesson.kind === 'example' ? time.example : time.explanation
      propose(node, { ...lesson, concept: id, level: levels[level]! }, minutes, whole, gains, 1)
      continue
    }
    const taught = Object.keys(known.lessons).length > 0
    // After two lessons that did not work, step down before trying again, but never to what is already mastered.
    const easier = known.failedLessons >= teaching.failedBeforeSwitch ? above.filter((candidate) => candidate < level) : []
    const item = pickItem(node, known, easier.length ? easier : [level], taught && proofs.length === 0 ? 'learn' : 'prove')
    if (!item) continue
    const expected = expectedSuccess(known.belief, levels.indexOf(item.level), guessOf(item, config), config)
    const productive = known.answers === 0 || (expected >= weights.productive[0]! && expected <= weights.productive[1]!) ? 1 : weights.outsideProductive
    const why: Reason = known.pending === 'retry' ? 'try-again' : known.answers === 0 ? 'first-check' : mastered >= 0 && proofs.length === 0 ? 'advance' : taught ? 'practise' : 'confirm'
    propose(node, { kind: taught ? 'exercise' : 'probe', ...withItem(node, item), why }, item.minutes, whole, gains, productive)
  }

  // An area left alone for too long comes first, so that weaknesses cannot hide.
  const waiting = candidates.filter(({ node }) => overdue(node))
  const pool = waiting.length ? waiting : candidates
  const best = pool.reduce<Candidate | undefined>((top, candidate) => (!top || candidate.score > top.score ? candidate : top), undefined)
  if (!best || (best.score < weights.minimum && !waiting.length)) return { end: 'nothing-worth-it' }
  return { activity: { ...best.activity, terms: best.terms }, score: best.score }
}

type Lesson = { kind: 'explanation' | 'example'; part: string; why: Reason }

/** Decides what help a concept needs now, if any. */
function lessonFor(known: ConceptState, node: Node, level: number, config: Config): Lesson | 'prerequisite' | undefined {
  const { teaching, causes } = config
  const { explanations, examples, misconceptions } = node.concept
  if (known.pending === 'help') {
    if (known.causes.prerequisite >= causes.likely && node.prerequisites.length > 0 && known.prerequisitesCheckedAt < known.failedLessons) return 'prerequisite'
    const switching = known.failedLessons >= teaching.failedBeforeSwitch
    const repair = misconceptions.find(({ id }) => id === known.misconception)?.repair
    if (repair && !switching && known.causes.misconception >= causes.likely) return { kind: 'explanation', part: repair, why: 'repair-misconception' }
    // The explanation not seen for the longest time, in the order they were written.
    const next = [...explanations].sort((a, b) => (known.lessons[a.id] ?? 0) - (known.lessons[b.id] ?? 0))[0]!
    return { kind: 'explanation', part: next.id, why: switching ? 'new-strategy' : 'explain' }
  }
  if (known.taught === 'explanation' && known.sure[level]! < teaching.exampleBelow) {
    const example = examples.find(({ id, level: at }) => levels.indexOf(at) <= level && known.lessons[id] === undefined)
    if (example) return { kind: 'example', part: example.id, why: 'show-example' }
  }
  return undefined
}
