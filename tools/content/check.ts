/** Every automated check on content. Each problem has a code, and tests/unit/content proves that each code can fire. */
import katex from 'katex'
import { choicesOf, instantiate, isAllowed, toleranceOf, withDerived } from '../../src/exercises/instance.ts'
import { checkAnswer } from '../../src/exercises/check.ts'
import { evaluate, namesIn, parseExpression, type Values } from '../../src/exercises/expression.ts'
import { areas, contentLocales, levels, type Concept, type ConceptText, type ContentIndex, type Item, type NumericAnswer, type Pack, type Shown, type Source } from '../../src/knowledge/content.ts'
import { isPublished } from '../../src/knowledge/graph.ts'
import { units, type Dimensions } from '../../src/knowledge/units.ts'
import { placeholder, readText, showNumber } from '../../src/ui/contentText.ts'
import { createRandom, pick } from '../../src/core/random.ts'
import { describe, dimensionsOf, sameDimensions } from './dimensions.ts'
import { figureNames, figureProblem } from './figure.ts'
import { fingerprint, translated, type RawContent } from './load.ts'
import { officialSchema, reviewSchema, sourcesSchema, structureSchema, textSchema, translationSchema } from './schema.ts'

export type Code =
  | 'schema' | 'text-logic' | 'missing-text' | 'text-keys' | 'placeholders' | 'raw-number' | 'outdated'
  | 'duplicate-id' | 'file-name' | 'reference' | 'cycle' | 'prerequisite-level' | 'unused'
  | 'expression' | 'no-values' | 'not-finite' | 'out-of-bounds' | 'rounding' | 'units'
  | 'wrong-answer' | 'one-correct' | 'same-options' | 'latex' | 'near-duplicate' | 'evidence' | 'official' | 'not-cross-checked'
  | 'incomplete-lesson' | 'figure'
export interface Problem { code: Code; where: string; message: string }
export interface Checked { problems: Problem[]; concepts: Concept[]; sources: Record<string, Source> }

const maximumSamples = 400
const numericParts = (item: Item): { where: string; part: NumericAnswer }[] =>
  item.type === 'numeric' ? [{ where: '', part: item }] : item.type === 'multistep' ? item.steps.map((step) => ({ where: `/${step.id}`, part: step })) : []
export const shownIn = (item: Item): Record<string, Shown> => ({ ...item.params, ...item.let })

/** Every combination of values when there are few, otherwise a large repeatable sample. */
export function samplesOf(item: Item): Values[] {
  const names = Object.keys(item.params)
  const lists = names.map((name) => choicesOf(item.params[name]!))
  const total = lists.reduce((product, list) => product * list.length, 1)
  const random = createRandom(1)
  const combinations = total <= 5000
    ? Array.from({ length: total }, (_, index) => { let rest = index; return Object.fromEntries(names.map((name, i) => { const list = lists[i]!; const value = list[rest % list.length]!; rest = Math.floor(rest / list.length); return [name, value] })) })
    : Array.from({ length: 5000 }, () => Object.fromEntries(names.map((name, i) => [name, pick(lists[i]!, random)])))
  const allowed = combinations.filter((values) => isAllowed(item, values))
  const step = Math.max(1, allowed.length / maximumSamples)
  return Array.from({ length: Math.min(allowed.length, maximumSamples) }, (_, i) => withDerived(item, allowed[Math.floor(i * step)]!))
}

export function checkContent(raw: RawContent): Checked {
  const problems: Problem[] = []
  const add = (code: Code, where: string, message: string) => { problems.push({ code, where, message }) }

  const sourcesResult = sourcesSchema.safeParse(raw.sources)
  if (!sourcesResult.success) add('schema', 'sources.yaml', sourcesResult.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '))
  const sources: Record<string, Source> = sourcesResult.data ?? ((raw.sources ?? {}) as Record<string, Source>)

  const concepts: Concept[] = []
  for (const { file, structure, texts } of raw.concepts) {
    const parsed = structureSchema.safeParse(structure)
    if (!parsed.success) { for (const issue of parsed.error.issues) add('schema', file, `${issue.path.join('.')}: ${issue.message}`); continue }
    const text: Partial<Record<(typeof contentLocales)[number], ConceptText>> = {}
    for (const locale of contentLocales) {
      const where = `${file} (${locale})`
      if (texts[locale] === undefined) { add('missing-text', where, 'There is no text file'); continue }
      const result = (locale === 'pt-BR' ? textSchema : translationSchema).safeParse(texts[locale])
      if (!result.success) {
        for (const issue of result.error.issues) add(issue.code === 'unrecognized_keys' ? 'text-logic' : 'schema', where, `${issue.path.join('.')}: ${issue.message}`)
        continue
      }
      if (locale === 'en-US' && 'matches' in result.data) {
        if (result.data.matches !== fingerprint(translated(texts['pt-BR']))) add('outdated', where, 'The Portuguese text changed. Compare the translation, then run: npm run content -- stamp <id>')
        delete (result.data as { matches?: string }).matches
      }
      text[locale] = result.data
    }
    if (text['pt-BR'] && text['en-US']) concepts.push({ ...parsed.data, text: { 'pt-BR': text['pt-BR'], 'en-US': text['en-US'] } })
    if (!file.endsWith(`/${parsed.data.area}/${parsed.data.id}.yaml`)) add('file-name', file, `Expected concepts/${parsed.data.area}/${parsed.data.id}.yaml`)
  }

  checkGraph(concepts, sources, add)
  for (const concept of concepts) {
    checkTexts(concept, add)
    checkFigures(concept, add)
    if (concept.format === '1.1') checkLesson(concept, add)
    for (const item of concept.items) checkItem(concept, item, add)
    checkEvidence(concept, add)
    checkReview(concept, raw.reviews[concept.id], add)
  }
  checkSimilar(concepts, add)
  for (const { file, data } of raw.official) {
    const result = officialSchema.safeParse(data)
    if (!result.success) for (const issue of result.error.issues) add('official', file, `${issue.path.join('.')}: ${issue.message}`)
  }
  return { problems, concepts, sources }
}

type Add = (code: Code, where: string, message: string) => void

function checkGraph(concepts: Concept[], sources: Record<string, Source>, add: Add) {
  const byId = new Map<string, Concept>()
  for (const concept of concepts) {
    if (byId.has(concept.id)) add('duplicate-id', concept.id, 'Two concepts have this id')
    byId.set(concept.id, concept)
  }
  for (const concept of concepts) {
    const unique = (kind: string, ids: string[]) => { for (const id of ids) if (ids.indexOf(id) !== ids.lastIndexOf(id)) { add('duplicate-id', concept.id, `Two ${kind} are called ${id}`); return } }
    const refer = (id: string, known: Iterable<string>, kind: string) => { if (![...known].includes(id)) add('reference', concept.id, `Unknown ${kind} ${id}`) }
    const explanations = concept.explanations.map(({ id }) => id), misconceptions = concept.misconceptions.map(({ id }) => id)
    unique('items', concept.items.map(({ id }) => id)); unique('explanations', explanations); unique('misconceptions', misconceptions); unique('objectives', concept.objectives); unique('examples', concept.examples.map(({ id }) => id))
    for (const { id, level } of concept.prerequisites) {
      refer(id, byId.keys(), 'prerequisite')
      const needed = byId.get(id)
      if (needed && !needed.items.some((item) => item.level === level)) add('prerequisite-level', concept.id, `${id} has no items at level ${level}, so that level can never be mastered`)
    }
    for (const { repair } of concept.misconceptions) refer(repair, explanations, 'explanation')
    for (const id of concept.sources) refer(id, Object.keys(sources), 'source')
    for (const relevance of Object.values(concept.relevance)) if (relevance.basis !== 'editorial') refer(relevance.basis, Object.keys(sources), 'source')
    for (const passage of Object.values(concept.passages)) if (passage.source !== 'original') refer(passage.source, Object.keys(sources), 'source')
    for (const objective of concept.objectives) if (!concept.items.some((item) => item.objective === objective)) add('unused', concept.id, `No item tests the objective ${objective}`)
    const used = JSON.stringify(concept.items)
    for (const { id } of concept.misconceptions) if (!used.includes(`"misconception":"${id}"`)) add('unused', concept.id, `No answer reveals the misconception ${id}`)
    for (const id of Object.keys(concept.passages)) if (!concept.items.some((item) => item.passage === id)) add('unused', concept.id, `No item uses the passage ${id}`)
    for (const item of concept.items) {
      refer(item.objective, concept.objectives, 'objective')
      if (item.passage) refer(item.passage, Object.keys(concept.passages), 'passage')
      for (const used of item.uses) refer(used, byId.keys(), 'concept')
      const tagged = item.type === 'choice' ? item.options : numericParts(item).flatMap(({ part }) => part.wrong)
      for (const { misconception } of tagged) if (misconception) refer(misconception, misconceptions, 'misconception')
      if (item.type === 'choice') unique(`options of ${item.id}`, item.options.map(({ id }) => id))
    }
  }
  const state = new Map<string, 'open' | 'done'>()
  const visit = (id: string, path: string[]) => {
    if (state.get(id) === 'done') return
    if (state.get(id) === 'open') { add('cycle', id, `Prerequisites form a circle: ${[...path.slice(path.indexOf(id)), id].join(' → ')}`); return }
    state.set(id, 'open')
    for (const next of byId.get(id)?.prerequisites ?? []) visit(next.id, [...path, id])
    state.set(id, 'done')
  }
  for (const id of byId.keys()) visit(id, [])
}

/** Every text of a concept, with a readable path and the item it belongs to. */
function textsOf(concept: Concept, text: ConceptText): { path: string; value: string; item?: Item }[] {
  const record = (path: string, entries: Record<string, string> | undefined, item?: Item) => Object.entries(entries ?? {}).map(([key, value]) => ({ path: `${path}/${key}`, value, ...(item && { item }) }))
  return [
    { path: 'title', value: text.title },
    ...record('objectives', text.objectives), ...record('explanations', text.explanations), 
    ...Object.entries(text.misconceptions).flatMap(([key, entry]) => (typeof entry === 'string' ? [{ path: `misconceptions/${key}`, value: entry }] : record(`misconceptions/${key}`, { ...entry }))),
    ...Object.entries(text.figures ?? {}).flatMap(([key, { labels, ...entry }]) => [...record(`figures/${key}`, entry), ...record(`figures/${key}/labels`, labels)]),
    ...Object.entries(text.examples).flatMap(([key, example]) => [{ path: `examples/${key}/prompt`, value: example.prompt }, ...example.steps.map((value, i) => ({ path: `examples/${key}/steps/${i + 1}`, value }))]),
    ...Object.entries(text.items).flatMap(([key, entry]) => {
      const item = concept.items.find(({ id }) => id === key)
      const { options, steps, rubric, why, solution, ...rest } = entry
      const plain = Object.fromEntries(Object.entries(rest).filter((pair): pair is [string, string] => pair[1] !== undefined))
      return [...record(`items/${key}`, plain, item), ...record(`items/${key}/solution`, typeof solution === 'string' ? { text: solution } : Object.fromEntries(solution.entries()), item), ...record(`items/${key}/why`, why, item), ...record(`items/${key}/options`, options, item), ...record(`items/${key}/steps`, steps, item), ...record(`items/${key}/rubric`, rubric, item)]
    }),
  ]
}
const placeholdersOf = (text: string) => [...text.matchAll(placeholder)].map((match) => match[1]!)
const isLiteral = (name: string) => /^-?\d+(\.\d+)?$/.test(name)

function checkTexts(concept: Concept, add: Add) {
  const expectedKeys = (item: Item): Record<string, string[]> => ({
    options: item.type === 'choice' ? item.options.filter(({ value }) => value === undefined).map(({ id }) => id) : [],
    steps: item.type === 'multistep' ? item.steps.map(({ id }) => id) : [],
    rubric: item.type === 'open' || item.type === 'essay' ? item.rubric : [],
  })
  const same = (where: string, expected: string[], found: string[]) => {
    const missing = expected.filter((key) => !found.includes(key)), extra = found.filter((key) => !expected.includes(key))
    if (missing.length || extra.length) add('text-keys', where, [missing.length && `missing ${missing.join(', ')}`, extra.length && `unexpected ${extra.join(', ')}`].filter(Boolean).join('; '))
  }
  for (const locale of contentLocales) {
    const text = concept.text[locale], where = `${concept.id} (${locale})`
    same(`${where} objectives`, concept.objectives, Object.keys(text.objectives))
    same(`${where} explanations`, concept.explanations.map(({ id }) => id), Object.keys(text.explanations))
    same(`${where} examples`, concept.examples.map(({ id }) => id), Object.keys(text.examples))
    same(`${where} misconceptions`, concept.misconceptions.map(({ id }) => id), Object.keys(text.misconceptions))
    same(`${where} figures`, Object.keys(concept.figures ?? {}), Object.keys(text.figures ?? {}))
    same(`${where} items`, concept.items.map(({ id }) => id), Object.keys(text.items))
    for (const item of concept.items) {
      const entry = text.items[item.id]
      if (entry) for (const [kind, keys] of Object.entries(expectedKeys(item))) same(`${where} items/${item.id}/${kind}`, keys, Object.keys(entry[kind as 'options'] ?? {}))
    }
    for (const { path, value, item } of textsOf(concept, text)) {
      const known = item ? shownIn(item) : {}
      const names = placeholdersOf(value)
      const unknown = names.filter((name) => !isLiteral(name) && !Object.hasOwn(known, name))
      if (unknown.length) { add('placeholders', `${where} ${path}`, `Unknown name ${unknown.join(', ')}`); continue }
      if (/\d[.,]\d/.test(value.replace(placeholder, ''))) add('raw-number', `${where} ${path}`, 'Write numbers with separators as [[1.5]] or [[1000]]')
      checkLatex(`${where} ${path}`, value, item, locale, add)
    }
  }
  const [source, translation] = contentLocales.map((locale) => new Map(textsOf(concept, concept.text[locale]).map(({ path, value }) => [path, placeholdersOf(value).sort().join(' ')])))
  for (const [path, names] of source!) {
    const other = translation!.get(path)
    if (other === undefined) { if (/\/(hint|steps\/\d+|solution\/\d+|why\/.+)$/.test(path)) add('text-keys', `${concept.id} ${path}`, 'Not translated') }
    else if (other !== names) add('placeholders', `${concept.id} ${path}`, `The languages use different values: "${names}" and "${other}"`)
  }
}

function checkLatex(where: string, text: string, item: Item | undefined, locale: (typeof contentLocales)[number], add: Add) {
  for (const seed of [1, 2]) {
    let values: Values = {}
    try { if (item) values = instantiate(item, seed).values } catch { return }
    const pieces = readText(text, values, item ? shownIn(item) : {}, locale)
    for (const piece of pieces) {
      if (piece.type !== 'math' && piece.type !== 'display') {
        if (/\\[()[\]a-z]/i.test(piece.value)) { add('latex', where, `A formula is not closed, or LaTeX is outside a formula: ${piece.value.slice(0, 60)}`); return }
        continue
      }
      try { katex.renderToString(piece.value, { throwOnError: true, strict: 'error', displayMode: piece.type === 'display' }) }
      catch (error) { add('latex', where, (error as Error).message); return }
    }
  }
}

function checkItem(concept: Concept, item: Item, add: Add) {
  const where = `${concept.id}/${item.id}`
  const parts = numericParts(item)
  const options = item.type === 'choice' ? item.options : []

  // Expressions may only use names that are already defined.
  const known = new Set(Object.keys(item.params))
  try {
    const allow = (source: string) => { for (const name of namesIn(parseExpression(source))) if (!known.has(name)) throw new Error(`Unknown name ${name} in "${source}"`) }
    item.where.forEach(allow)
    for (const [name, derived] of Object.entries(item.let)) { allow(derived.value); known.add(name) }
    for (const { part } of parts) { allow(part.answer); part.wrong.forEach(({ value }) => { allow(value) }) }
    for (const { value } of options) if (value !== undefined) allow(value)
  } catch (error) { add('expression', where, (error as Error).message); return }

  checkUnits(where, item, parts.map(({ part }) => part), add)

  if (item.type === 'choice' && options.filter(({ correct }) => correct).length !== 1) add('one-correct', where, 'Exactly one option must be correct')
  const samples = samplesOf(item)
  if (samples.length === 0) { add('no-values', where, 'No combination of values passes every condition'); return }
  const shown = shownIn(item)

  for (const values of samples) {
    const example = JSON.stringify(values)
    const broken = Object.entries(values).find(([, value]) => !Number.isFinite(value))
    if (broken) { add('not-finite', where, `${broken[0]} with ${example}`); return }
    for (const { where: step, part } of parts) {
      const answer = evaluate(part.answer, values), tolerance = toleranceOf(part)
      if (!Number.isFinite(answer)) { add('not-finite', where + step, `The answer with ${example}`); return }
      if (answer < part.bounds[0] || answer > part.bounds[1]) { add('out-of-bounds', where + step, `${answer} with ${example}`); return }
      const exact = Math.abs(answer * 10 ** part.decimals - Math.round(answer * 10 ** part.decimals)) < 1e-6
      if (!exact && !part.rounded) { add('rounding', where + step, `${answer} needs more than ${part.decimals} decimals with ${example}`); return }
      const seen = [answer]
      for (const { value } of part.wrong) {
        const wrong = evaluate(value, values)
        if (!Number.isFinite(wrong)) { add('not-finite', where + step, `Wrong answer ${value} with ${example}`); return }
        if (seen.some((other) => Math.abs(other - wrong) <= 2 * tolerance)) { add('wrong-answer', where + step, `"${value}" gives ${wrong}, the same as another answer, with ${example}`); return }
        seen.push(wrong)
      }
    }
    if (item.type === 'choice') {
      const texts = options.map((option) => option.value === undefined
        ? readText(concept.text['pt-BR'].items[item.id]?.options?.[option.id] ?? option.id, values, shown, 'pt-BR').map(({ value }) => value).join('').toLowerCase().replace(/\s+/g, ' ')
        : showNumber(evaluate(option.value, values), option, 'pt-BR'))
      if (options.some(({ value }) => value !== undefined && !Number.isFinite(evaluate(value, values)))) { add('not-finite', where, `An option with ${example}`); return }
      if (new Set(texts).size !== texts.length) { add('same-options', where, `${texts.join(' | ')} with ${example}`); return }
    }
  }
}

function checkUnits(where: string, item: Item, parts: NumericAnswer[], add: Add) {
  const known: Record<string, Dimensions> = {}
  const dimensions = (shown: { unit?: keyof typeof units | undefined }): Dimensions => (shown.unit ? units[shown.unit].dimensions : {})
  for (const [name, param] of Object.entries(item.params)) known[name] = dimensions(param)
  const agree = (source: string, expected: Dimensions) => {
    const found = dimensionsOf(source, known)
    if (!sameDimensions(found, expected)) throw new Error(`"${source}" gives ${describe(found)}, not ${describe(expected)}`)
  }
  try {
    item.where.forEach((condition) => dimensionsOf(condition, known))
    for (const [name, derived] of Object.entries(item.let)) { agree(derived.value, dimensions(derived)); known[name] = dimensions(derived) }
    for (const part of parts) agree(part.answer, dimensions(part))
    if (item.type === 'choice') for (const option of item.options) if (option.value !== undefined && option.correct) agree(option.value, dimensions(option))
  } catch (error) { add('units', where, (error as Error).message) }
}

/** A level can only be mastered with two families of items, one of them in an unfamiliar context. */
function checkEvidence(concept: Concept, add: Add) {
  for (const level of levels) {
    const items = concept.items.filter((item) => item.level === level)
    if (items.length === 0) continue
    const families = new Set(items.map(({ family }) => family))
    if (families.size < 2) add('evidence', concept.id, `Level ${level} has ${families.size} family of items. It needs 2`)
    if (!items.some(({ context }) => context === 'unfamiliar')) add('evidence', concept.id, `Level ${level} has no unfamiliar context`)
  }
}

/** What a review vouches for: everything a student sees and is graded by, but not the status itself. */
export function conceptFingerprint(concept: Concept): string {
  return fingerprint({ ...concept, status: null })
}

function checkReview(concept: Concept, raw: unknown, add: Add) {
  const needed = concept.status === 'cross_checked' || concept.status === 'human_reviewed'
  const fail = (message: string) => { add('not-cross-checked', concept.id, message) }
  if (raw === undefined) { if (needed) fail(`Status is ${concept.status}, but content/checks has no record`); return }
  const result = reviewSchema.safeParse(raw)
  if (!result.success) { fail(result.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')); return }
  const review = result.data
  if (review.content !== conceptFingerprint(concept)) { fail('The concept changed after it was checked'); return }
  for (const item of concept.items) {
    if (item.type === 'open' || item.type === 'essay') continue
    const given = review.answers[item.id] ?? []
    for (const seed of [1, 2]) {
      const written = given[seed - 1]
      // Sheets show the options as letters, because their ids can hint at the answer.
      const answer = item.type === 'choice' ? instantiate(item, seed).optionOrder['ABCDE'.indexOf(String(written))] : written
      let correct = false
      try { correct = answer !== undefined && checkAnswer(item, instantiate(item, seed), answer).correct } catch { /* Reported below. */ }
      if (!correct) fail(`${item.id}, version ${seed}: the second solution (${JSON.stringify(written)}) disagrees with the answer key`)
    }
  }
  if (needed && !review.independent) fail('The second solution came from someone who knew the answers')
  if (needed && !(review.facts && review.translation)) fail('Facts and translation were not both compared')
}

function checkSimilar(concepts: Concept[], add: Add) {
  const triples = (text: string) => {
    const words = text.replace(placeholder, '#').toLowerCase().normalize('NFD').replace(/[^a-z0-9#\s]/g, '').split(/\s+/)
    return new Set(words.slice(2).map((_, i) => words.slice(i, i + 3).join(' ')))
  }
  const prompts = concepts.flatMap((concept) => concept.items.map((item) => {
    const text = concept.text['pt-BR'].items[item.id]
    return { where: `${concept.id}/${item.id}`, words: triples([text?.prompt ?? '', ...Object.values(text?.options ?? {})].join(' ')) }
  }))
  prompts.forEach((a, i) => {
    for (const b of prompts.slice(i + 1)) {
      const shared = [...a.words].filter((word) => b.words.has(word)).length
      if (shared / (a.words.size + b.words.size - shared) > 0.6) add('near-duplicate', a.where, `Almost the same text as ${b.where}`)
    }
  })
}

/** Drawings are part of the app's own page, so they may only draw: no scripts, no addresses, no colors of their own. */
function checkFigures(concept: Concept, add: Add) {
  for (const [id, figure] of Object.entries(concept.figures ?? {})) {
    const where = `${concept.id} figures/${id}`, { problem, labels } = figureProblem(figure.svg)
    if (problem) { add('figure', where, problem); continue }
    for (const locale of contentLocales) {
      const text = concept.text[locale], given = Object.keys(text.figures?.[id]?.labels ?? {})
      const missing = labels.filter((label) => !given.includes(label)), extra = given.filter((label) => !labels.includes(label))
      if (text.figures?.[id] && (missing.length || extra.length)) add('figure', where, `Labels in ${locale}: missing ${missing.join(', ') || 'none'}; unexpected ${extra.join(', ') || 'none'}`)
    }
  }
  const places = contentLocales.map((locale) => textsOf(concept, concept.text[locale]).flatMap(({ path, value }) => figureNames(value).map((name) => `${path} ${name}`)).sort())
  const allowed = /^(explanations\/|examples\/)/
  for (const place of places[0]!) {
    const [path, name] = place.split(' ') as [string, string]
    if (!allowed.test(path)) add('figure', `${concept.id} ${path}`, 'Figures belong in explanations and examples')
    else if (!concept.figures?.[name]) add('figure', `${concept.id} ${path}`, `Unknown figure ${name}`)
  }
  if (places[0]!.join() !== places[1]!.join()) add('figure', concept.id, 'The languages show different figures, or in different places')
  for (const id of Object.keys(concept.figures ?? {})) if (!places[0]!.some((place) => place.endsWith(` ${id}`))) add('figure', concept.id, `No text shows the figure ${id}`)
}

/** Format 1.1: everything that a student needs in order to learn the concept here, and not only to be asked about it. */
function checkLesson(concept: Concept, add: Add) {
  const fail = (message: string) => { add('incomplete-lesson', concept.id, message) }
  for (const kind of ['intuition', 'precise', 'alternative'] as const) if (!concept.explanations.some((other) => other.kind === kind && other.level === undefined)) fail(`There is no explanation of the kind ${kind} for every level`)
  const asked = levels.filter((level) => concept.items.some((item) => item.level === level))
  const needed = asked.filter((level, i) => i === 0 || levels.indexOf(level) > levels.indexOf('enem'))
  for (const level of needed) if (!concept.examples.some((example) => example.level === level)) fail(`There is no worked example at level ${level}`)
  for (const item of concept.items) if (item.type === 'numeric' && item.wrong.length === 0) fail(`${item.id} foresees no wrong answer`)
  for (const locale of contentLocales) {
    const text = concept.text[locale]
    for (const [id, entry] of Object.entries(text.misconceptions)) if (typeof entry === 'string') fail(`${locale}: the misconception ${id} does not say how to avoid it`)
    for (const item of concept.items) if (item.type === 'choice') {
      const wrong = item.options.filter(({ correct }) => !correct).map(({ id }) => id), given = Object.keys(text.items[item.id]?.why ?? {})
      if (wrong.some((id) => !given.includes(id)) || given.some((id) => !wrong.includes(id))) fail(`${locale}: ${item.id} must say why each wrong option is wrong, and only those`)
    }
    for (const level of needed) if (!text.search?.[level]) fail(`${locale}: there are no search words for level ${level}`)
    for (const level of Object.keys(text.search ?? {})) if (!asked.includes(level as (typeof levels)[number])) fail(`${locale}: there are search words for ${level}, which has no questions`)
  }
}

/** Read once when the app starts. Only what students may see. */
export function buildIndex(packs: Pack[]): ContentIndex {
  const published = packs.flatMap(({ concepts }) => concepts).filter(isPublished)
  const concepts = published.map(({ id, area, minutes, prerequisites, relevance, explanations, examples, misconceptions, items, text: { 'pt-BR': text } }) => ({
    id, area, minutes, prerequisites, relevance, misconceptions, items,
    explanations: explanations.map((explanation) => ({ ...explanation, minutes: readingMinutes(text.explanations[explanation.id]!) })),
    examples: examples.map((example) => ({ ...example, minutes: readingMinutes([text.examples[example.id]!.prompt, ...text.examples[example.id]!.steps].join('\n')) })),
  }))
  return { format: '1.0', version: fingerprint(concepts), concepts, titles: Object.fromEntries(published.map(({ id, text }) => [id, { 'pt-BR': text['pt-BR'].title, 'en-US': text['en-US'].title }])) }
}

/** Time to study a text, to the half minute. Slower than plain reading, since it has formulas to follow and figures to look at. */
export function readingMinutes(text: string): number {
  const formulas = text.split(/\\[([]/).length - 1, words = text.replace(/\\\([^]*?\\\)|\\\[[^]*?\\\]/g, ' ').split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.round(2 * (words / 130 + formulas * 0.07 + figureNames(text).length * 0.5)) / 2)
}

/** One pack per area. Drafts are never packaged. */
export function buildPacks({ concepts, sources }: Pick<Checked, 'concepts' | 'sources'>): Pack[] {
  return areas.map((area) => {
    const included = concepts.filter((concept) => concept.area === area && concept.status !== 'draft')
    const used = new Set(included.flatMap((concept) => [...concept.sources, ...Object.values(concept.passages).map(({ source }) => source)]))
    return { format: '1.0' as const, area, sources: Object.fromEntries(Object.entries(sources).filter(([id]) => used.has(id))), concepts: included }
  }).filter((pack) => pack.concepts.length > 0)
}
