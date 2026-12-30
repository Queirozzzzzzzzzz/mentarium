import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { buildPacks, checkContent, conceptFingerprint, type Code } from '../../../tools/content/check.ts'
import { loadContent, type RawContent } from '../../../tools/content/load.ts'
import { instantiate } from '../../../src/exercises/instance.ts'
import { base, choice, draft, lesson, rawOf, type Draft } from './fixture.ts'

const root = join(import.meta.dirname, '../../..')
const codes = (raw: RawContent) => [...new Set(checkContent(raw).problems.map(({ code }) => code))]
const change = (edit: (draft: Draft) => void): RawContent => { const made = draft(); edit(made); return rawOf(made) }
const second = (edit: (draft: Draft) => void = () => undefined): Draft => {
  const made = draft()
  made.structure.id = 'mat.outro'; made.file = 'concepts/matematica/mat.outro.yaml'
  for (const [text, prompt, question] of [[made.pt, 'Escreva o número que segue', 'Qual destas é redonda?'], [made.en, 'Write the number that follows', 'Which of these is round?']] as const) { text.items.soma.prompt = `${prompt} [[x]]`; text.items.escolha.prompt = question; text.items.escolha.options = { a: 'α', b: 'β', c: 'γ', d: 'δ' } }
  edit(made)
  return made
}
const official = { id: 'enem-2020-1', exam: 'enem', year: 2020, booklet: 'azul', question: 1, url: 'https://example.org/', accessed: '2026-01-01', license: 'terms', answer: 'A', answer_source: 'https://example.org/', lang: 'pt-BR', concepts: ['mat.teste'], text: 'x' }
const single = () => { const made = draft(); made.structure.items[0].params = { x: { in: [2] } }; made.structure.status = 'cross_checked'; return made }
/** Records hold the letters printed on the sheets. The right option of the fixture is `a`. */
const letters = (made: Draft) => [1, 2].map((seed) => 'ABCDE'[instantiate(checkContent(rawOf(made)).concepts[0]!.items.find(({ id }) => id === 'escolha')!, seed).optionOrder.indexOf('a')]!)
const review = (more: object = {}) => {
  const { concepts } = checkContent(rawOf(draft()))
  const key = [1, 2].map(() => 0)
  return { content: conceptFingerprint(concepts[0]!), solver: 'x', date: '2026-01-01', independent: true, answers: { soma: key, escolha: letters(draft()) }, facts: true, translation: true, ...more }
}

const incomplete = (edit: (made: Draft) => void) => { const made = lesson(); edit(made); return rawOf(made) }
const drawing = (svg: string) => incomplete(({ structure }) => { structure.figures.f.svg = svg + structure.figures.f.svg })

/** Each entry breaks one thing. Every check must be able to fail. */
const broken: [Code, string, () => RawContent][] = [
  ['schema', 'an unknown status', () => change(({ structure }) => { structure.status = 'perfect' })],
  ['schema', 'an unknown field', () => change(({ structure }) => { structure.extra = 1 })],
  ['schema', 'an empty text', () => change(({ pt }) => { pt.title = '' })],
  ['schema', 'a source without an address', () => change(({ sources }) => { delete sources.s.url })],
  ['text-logic', 'an answer inside a text file', () => change(({ en }) => { en.items.soma.answer = 'x + 2' })],
  ['missing-text', 'no English file', () => { const raw = rawOf(draft()); delete raw.concepts[0]!.texts['en-US']; return raw }],
  ['text-keys', 'an option without text', () => change(({ en }) => { delete en.items.escolha.options.b })],
  ['text-keys', 'a hint in one language only', () => change(({ en }) => { delete en.items.soma.hint })],
  ['placeholders', 'an unknown value', () => change(({ pt }) => { pt.items.soma.hint = '[[z]]' })],
  ['placeholders', 'a value missing from the translation', () => change(({ en }) => { en.items.soma.solution = 'Add one' })],
  ['raw-number', 'a decimal comma typed by hand', () => change(({ pt }) => { pt.explanations.e = 'Vale 0,5 ou [[0.5]]' })],
  ['outdated', 'a translation of an older text', () => change(({ en }) => { en.matches = '000000000000' })],
  ['duplicate-id', 'two objectives with one id', () => change(({ structure }) => { structure.objectives.push('o') })],
  ['duplicate-id', 'two concepts with one id', () => rawOf(draft(), second((made) => { made.structure.id = 'mat.teste'; made.file = draft().file }))],
  ['file-name', 'a file in the wrong folder', () => change((made) => { made.file = 'concepts/fisica/mat.teste.yaml' })],
  ['reference', 'an unknown prerequisite', () => change(({ structure }) => { structure.prerequisites = [{ id: 'mat.nada', level: 'enem' }] })],
  ['reference', 'an unknown source', () => change(({ structure }) => { structure.sources = ['nada'] })],
  ['reference', 'an unknown misconception', () => change(({ structure }) => { structure.items[1].options[1].misconception = 'nada' })],
  ['cycle', 'two concepts that need each other', () => { const one = draft(); one.structure.prerequisites = [{ id: 'mat.outro', level: 'enem' }]; return rawOf(one, second(({ structure }) => { structure.prerequisites = [{ id: 'mat.teste', level: 'enem' }] })) }],
  ['prerequisite-level', 'a level the prerequisite never tests', () => { const one = draft(); one.structure.prerequisites = [{ id: 'mat.outro', level: 'ita' }]; return rawOf(one, second()) }],
  ['unused', 'an objective without items', () => change(({ structure, pt, en }) => { structure.objectives.push('p'); pt.objectives.p = 'p'; en.objectives.p = 'p' })],
  ['unused', 'a misconception that no answer reveals', () => change(({ structure, pt, en }) => { structure.misconceptions.push({ id: 'n', repair: 'e' }); pt.misconceptions.n = 'n'; en.misconceptions.n = 'n' })],
  ['expression', 'a formula with an unknown name', () => change(({ structure }) => { structure.items[0].answer = 'y + 1' })],
  ['expression', 'a formula that cannot be read', () => change(({ structure }) => { structure.items[0].answer = 'x +' })],
  ['no-values', 'conditions that nothing satisfies', () => change(({ structure }) => { structure.items[0].where = ['x > 100'] })],
  ['not-finite', 'a division by zero', () => change(({ structure }) => { structure.items[0].answer = '1 / (x - 2)' })],
  ['out-of-bounds', 'an implausible answer', () => change(({ structure }) => { structure.items[0].answer = '100 * x' })],
  ['rounding', 'an endless decimal', () => change(({ structure }) => { structure.items[0].answer = 'x / 3' })],
  ['units', 'metres added to seconds', () => change(({ structure }) => { structure.items[0].params = { x: { in: [2], unit: 'm' }, t: { in: [1], unit: 's' } }; structure.items[0].answer = 'x + t' })],
  ['units', 'an answer in the wrong unit', () => change(({ structure }) => { structure.items[0].unit = 'kg' })],
  ['wrong-answer', 'a mistake equal to the right answer', () => change(({ structure }) => { structure.items[0].wrong[0].value = '1 + x' })],
  ['one-correct', 'two correct options', () => change(({ structure }) => { structure.items[1].options[1].correct = true })],
  ['one-correct', 'no correct option', () => change(({ structure }) => { structure.items[1].options[0].correct = false })],
  ['same-options', 'two options that look the same', () => change(({ pt }) => { pt.items.escolha.options.b = 'Triângulo' })],
  ['latex', 'a formula that cannot be drawn', () => change(({ pt }) => { pt.explanations.e = '\\(\\frac{1}{\\) [[0.5]]' })],
  ['latex', 'a formula that is not closed', () => change(({ pt }) => { pt.explanations.e = '\\(x = [[0.5]]' })],
  ['near-duplicate', 'a copied question', () => change(({ structure, pt, en }) => { structure.items.push(choice('copia')); pt.items.copia = pt.items.escolha; en.items.copia = en.items.escolha })],
  ['evidence', 'only one family at a level', () => change(({ structure }) => { structure.items[1].family = structure.items[0].family })],
  ['evidence', 'no unfamiliar context', () => change(({ structure }) => { structure.items[1].context = 'familiar' })],
  ['official', 'an official item without its answer source', () => change((made) => { made.official = [{ file: 'official/a.yaml', data: { ...official, answer_source: undefined } }] })],
  ['not-cross-checked', 'the status without a record', () => change(({ structure }) => { structure.status = 'cross_checked' })],
  ['incomplete-lesson', 'no alternative explanation', () => incomplete(({ structure }) => { structure.explanations[2].kind = 'precise' })],
  ['incomplete-lesson', 'an alternative only for a harder level', () => incomplete(({ structure }) => { structure.explanations[2].level = 'ita' })],
  ['incomplete-lesson', 'no worked example at the lowest level', () => incomplete(({ structure }) => { structure.examples[0].level = 'foundation' })],
  ['incomplete-lesson', 'a mistake without a way to avoid it', () => incomplete(({ en }) => { en.misconceptions.m = 'Subtracts' })],
  ['incomplete-lesson', 'a wrong option without a reason', () => incomplete(({ pt, en }) => { delete pt.items.escolha.why.c; delete en.items.escolha.why.c })],
  ['incomplete-lesson', 'a numeric question that foresees no mistake', () => incomplete(({ structure }) => { structure.items[0].wrong = [] })],
  ['incomplete-lesson', 'no search words in one language', () => incomplete(({ en }) => { delete en.search })],
  ['incomplete-lesson', 'search words for a level without questions', () => incomplete(({ pt }) => { pt.search.ita = pt.search.enem })],
  ['figure', 'a script', () => drawing('<script>x</script>')],
  ['figure', 'an event handler', () => drawing('<g onclick="x"></g>')],
  ['figure', 'an outside address', () => drawing('<path class="line" d="M0 0" href="https://example.org"/>')],
  ['figure', 'a color of its own', () => drawing('<path fill="red" d="M0 0"/>')],
  ['figure', 'text that is not a label', () => drawing('<text x="1" y="1">Lado</text>')],
  ['figure', 'an element that is not closed', () => drawing('<g>')],
  ['figure', 'a label without text', () => incomplete(({ en }) => { delete en.figures.f.labels.lado })],
  ['figure', 'a figure that no text shows', () => incomplete(({ pt, en }) => { for (const text of [pt, en]) text.explanations.a = text.explanations.p })],
  ['figure', 'a figure that one language does not show', () => incomplete(({ en }) => { en.explanations.a = 'A line' })],
  ['figure', 'an unknown figure', () => incomplete(({ pt, en }) => { for (const text of [pt, en]) text.explanations.p = '{{outra}}' })],
  ['figure', 'a figure inside a question', () => incomplete(({ pt, en }) => { for (const text of [pt, en]) text.items.soma.hint = 'x\n{{f}}' })],
  ['text-keys', 'a figure without a description', () => incomplete(({ en }) => { delete en.figures })],
  ['not-cross-checked', 'a second solution that disagrees', () => change((made) => { made.reviews = { 'mat.teste': review() } })],
]

describe('content checks', () => {
  test('accept a valid concept', () => { expect(checkContent(rawOf(draft())).problems).toEqual([]) })
  test('accept two related concepts and an official item', () => {
    const one = draft(); one.structure.prerequisites = [{ id: 'mat.outro', level: 'enem' }]; one.official = [{ file: 'official/a.yaml', data: official }]
    expect(checkContent(rawOf(one, second())).problems).toEqual([])
  })
  test('accept a complete lesson', () => { expect(checkContent(rawOf(lesson())).problems).toEqual([]) })
  test('let each language choose its own search words', () => {
    const made = lesson(), raw = rawOf(made)
    ;(raw.concepts[0]!.texts['pt-BR'] as Draft['pt']).search = { enem: { youtube: ['outra aula'], google: ['outro texto', 'exercícios'] } }
    expect(codes(raw)).toEqual([])
  })
  test.each(broken)('%s: %s', (code, _name, make) => { expect(codes(make())).toEqual([code]) })
  test('every check has a broken example', () => {
    const type = /export type Code =([^]*?)\nexport/.exec(readFileSync(join(root, 'tools/content/check.ts'), 'utf8'))![1]!
    const all = [...type.matchAll(/'([a-z-]+)'/g)].map((match) => match[1]!)
    expect(all.length).toBeGreaterThan(20)
    expect([...new Set(broken.map(([code]) => code))].sort()).toEqual(all.sort())
  })
})

describe('cross-checking', () => {
  const record = (made: Draft, more: object = {}) => ({ content: conceptFingerprint(checkContent(rawOf(made)).concepts[0]!), solver: 'x', date: '2026-01-01', independent: true, answers: { soma: [3, 3], escolha: letters(made) }, facts: true, translation: true, ...more })
  const withRecord = (more: object = {}, edit: (made: Draft) => void = () => undefined) => { const made = single(); made.reviews = { 'mat.teste': record(made, more) }; edit(made); return rawOf(made) }
  test('accepts an independent, complete record', () => { expect(codes(withRecord())).toEqual([]) })
  test.each([
    ['by the author', { independent: false }], ['with unchecked facts', { facts: false }], ['with an uncompared translation', { translation: false }],
    ['with another answer', { answers: { soma: [3, 4], escolha: letters(single()) } }], ['with a missing answer', { answers: { soma: [3, 3] } }], ['with the id of an option', { answers: { soma: [3, 3], escolha: ['a', 'a'] } }],
  ])('refuses a record %s', (_name, more) => { expect(codes(withRecord(more))).toEqual(['not-cross-checked']) })
  test('expires when the concept changes', () => { expect(codes(withRecord({}, ({ pt }) => { pt.title = 'Outro' }))).toEqual(['not-cross-checked']) })
})

describe('packs', () => {
  test('leave drafts out and carry only the sources they use', () => {
    const made = draft(); made.sources.t = { ...made.sources.s }
    const other = second(({ structure }) => { structure.status = 'draft' })
    const packs = buildPacks(checkContent(rawOf(made, other)))
    expect(packs.map(({ area, concepts }) => [area, concepts.map(({ id }) => id)])).toEqual([['matematica', ['mat.teste']]])
    expect(Object.keys(packs[0]!.sources)).toEqual(['s'])
  })
  test('the fixture is what the format requires', () => { expect(base().format).toBe('1.0') })
})

describe('the real content', () => {
  const checked = checkContent(loadContent(join(root, 'content')))
  test('has no problems', () => { expect(checked.problems).toEqual([]) })
  test('covers all 13 areas', () => { expect(buildPacks(checked)).toHaveLength(13) })
})
