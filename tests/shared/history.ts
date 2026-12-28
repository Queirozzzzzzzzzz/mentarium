/** Invents a student with some months of study, whose topics end in all six states. Uses the real content. */
import { eventId, type StudyEvent } from '../../src/core/events.ts'
import { day, minute } from '../../src/core/time.ts'
import { config } from '../../src/engine/config.ts'
import { apply, initialState, standingOf, type Standing, type State } from '../../src/engine/state.ts'
import { levels, type ContentIndex } from '../../src/knowledge/content.ts'
import { buildGraph } from '../../src/knowledge/graph.ts'

type NewEvent = StudyEvent extends infer E ? E extends StudyEvent ? Omit<E, 'id' | 'at' | 'schema'> : never : never

export function longHistory(index: ContentIndex, now: number, utcOffsetMinutes: number): { events: StudyEvent[]; state: State; topics: Record<Standing, string> } {
  const graph = buildGraph(index.concepts), events: StudyEvent[] = []
  let state = initialState(), at = now
  const log = (event: NewEvent) => {
    const full = { id: eventId('past', events.length + 1), at, schema: 1, ...event } as StudyEvent
    events.push(full)
    state = apply(state, full, graph)
  }
  /** One day of study, `ago` days before now. */
  const session = (ago: number, work: () => void, complete = true) => {
    at = now - ago * day
    log({ type: 'session_started', session: eventId('past', events.length + 1), utcOffsetMinutes, engine: config.version, content: index.version })
    work()
    if (complete) log({ type: 'session_completed', activeMs: minute })
  }
  const terms = { exam: 0, retention: 0, information: 0, depth: 0, minutes: 2, fit: 1 }
  const ask = (concept: string, item: string, correct: boolean, { hint = false, review = false } = {}) => {
    const { level } = graph.get(concept)!.concept.items.find(({ id }) => id === item)!
    log({ type: 'activity_presented', activity: { kind: review ? 'review' : 'exercise', concept, level, item, seed: events.length, why: review ? 'review' : 'practise', terms } })
    at += 3 * minute
    if (hint) log({ type: 'hint_used', activeMs: minute })
    log({ type: 'answer_submitted', given: 0, correct, activeMs: 2 * minute })
  }
  const teach = (concept: string) => {
    log({ type: 'activity_presented', activity: { kind: 'explanation', concept, level: 'enem', part: graph.get(concept)!.concept.explanations[0]!.id, why: 'explain', terms } })
    at += 4 * minute
    log({ type: 'explanation_viewed', activeMs: 4 * minute })
  }
  const standing = (concept: string, when = at) => standingOf(state.concepts[concept], when).standing
  /** Right answers on several days, until it is mastered. Returns how many days ago that was. */
  const master = (concept: string, from: number): number => {
    const items = [...graph.get(concept)!.concept.items].sort((a, b) => levels.indexOf(b.level) - levels.indexOf(a.level))
    for (let ago = from; ago > from - 40; ago -= 2) {
      session(ago, () => { for (const { id } of items) ask(concept, id, true) })
      if (standing(concept) === 'mastered') return ago
    }
    throw new Error(`${concept} was never mastered`)
  }
  // Topics that are not built on each other, so that they do not change each other.
  const chosen: string[] = []
  for (const { id, items, prerequisites } of index.concepts) {
    const related = chosen.some((other) => prerequisites.some((needed) => needed.id === other) || graph.get(other)!.prerequisites.some((needed) => needed.id === id))
    if (!related && items.length >= 3 && items.every(({ type }) => type !== 'open')) chosen.push(id)
  }
  const [retained, review, mastered, learning, study] = chosen as [string, string, string, string, string]
  if (!study) throw new Error('Not enough independent topics')

  const first = master(retained, 100)
  for (const ago of [first - 25, first - 55, 5]) session(ago, () => { ask(retained, graph.get(retained)!.concept.items[0]!.id, true, { review: true }) })
  master(review, 60)
  session(12, () => { teach(learning); ask(learning, graph.get(learning)!.concept.items[0]!.id, false); ask(learning, graph.get(learning)!.concept.items[1]!.id, true, { hint: true }) }, false)
  session(10, () => { for (const { id } of graph.get(study)!.concept.items) ask(study, id, false) }, false)
  master(mastered, 7)
  events.sort((a, b) => a.at - b.at)
  events.forEach((event, i) => { event.id = eventId('past', i + 1) })
  state = events.reduce((sum, event) => apply(sum, event, graph), initialState())
  const untouched = index.concepts.find(({ id }) => (state.concepts[id]?.answers ?? 0) === 0)!.id
  return { events, state, topics: { retained, 'needs-review': review, mastered, learning, 'needs-study': study, 'not-assessed': untouched } }
}
