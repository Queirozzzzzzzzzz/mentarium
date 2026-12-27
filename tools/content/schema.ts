/** Content format 1.0. This file is the authority; docs/CONTENT_FORMAT.md explains it. */
import { z } from 'zod'
import { areas, levels, numberFormats, statuses } from '../../src/knowledge/content.ts'
import { unitIds } from '../../src/knowledge/units.ts'

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lower-case letters, digits and hyphens')
const conceptId = z.string().regex(/^[a-z]{3}(\.[a-z0-9]+(-[a-z0-9]+)*)+$/, 'Use an id such as mat.porcentagem.variacao')
const name = z.string().regex(/^[a-zA-Z][a-zA-Z0-9]*$/)
const expression = z.union([z.string().min(1), z.number().transform(String)])
const text = z.string().trim().min(1)
const level = z.enum(levels)
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const shown = { format: z.enum(numberFormats).default('number'), unit: z.enum(unitIds).optional() }

const numeric = {
  answer: expression,
  decimals: z.int().min(0).max(6).default(0),
  /** The student is asked to round, because the exact answer has more decimals. */
  rounded: z.boolean().default(false),
  /** The range of believable answers, chosen by the author. */
  bounds: z.tuple([z.number(), z.number()]),
  unit: shown.unit,
  wrong: z.array(z.strictObject({ value: expression, misconception: id.optional() })).default([]),
}

const base = {
  id,
  family: id,
  objective: id,
  level,
  context: z.enum(['familiar', 'unfamiliar']),
  params: z.record(name, z.union([
    z.strictObject({ in: z.array(z.number()).min(1), ...shown }),
    z.strictObject({ from: z.number(), to: z.number(), step: z.number().positive(), ...shown }),
  ])).default({}),
  let: z.record(name, z.union([z.strictObject({ value: expression, ...shown }), expression.transform((value) => ({ value, format: 'number' as const }))])).default({}),
  where: z.array(z.string()).default([]),
  /** Prerequisite concepts that solving this item also exercises. */
  uses: z.array(conceptId).default([]),
  passage: id.optional(),
  minutes: z.number().positive().max(60),
}

const item = z.discriminatedUnion('type', [
  z.strictObject({ ...base, type: z.literal('numeric'), ...numeric }),
  z.strictObject({ ...base, type: z.literal('choice'), options: z.array(z.strictObject({ id, correct: z.boolean().default(false), value: expression.optional(), misconception: id.optional(), ...shown })).min(3).max(5) }),
  z.strictObject({ ...base, type: z.literal('multistep'), steps: z.array(z.strictObject({ id, ...numeric })).min(2) }),
  z.strictObject({ ...base, type: z.literal('open'), rubric: z.array(id).min(2) }),
  z.strictObject({ ...base, type: z.literal('essay'), rubric: z.array(id).min(2) }),
])

const relevance = z.strictObject({ value: z.number().min(0).max(1), basis: z.string().min(1) }).optional()

export const structureSchema = z.strictObject({
  format: z.literal('1.0'),
  id: conceptId,
  area: z.enum(areas),
  license: z.literal('CC-BY-SA-4.0'),
  status: z.enum(statuses),
  minutes: z.number().positive().max(60),
  prerequisites: z.array(z.strictObject({ id: conceptId, level })).default([]),
  objectives: z.array(id).min(1),
  relevance: z.strictObject({ enem: relevance, fuvest: relevance, ita: relevance }),
  matrix: z.array(z.string().regex(/^enem\.(lc|mt|cn|ch|red)\.[HC]\d{1,2}$/)).default([]),
  explanations: z.array(z.strictObject({ id, kind: z.enum(['intuition', 'precise', 'alternative']) })).min(1),
  examples: z.array(z.strictObject({ id, level })).default([]),
  misconceptions: z.array(z.strictObject({ id, repair: id })).default([]),
  passages: z.record(id, z.strictObject({ lang: z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/), source: id, text })).default({}),
  items: z.array(item).min(1),
  sources: z.array(id).min(1),
})

export const textSchema = z.strictObject({
  title: text,
  objectives: z.record(id, text),
  explanations: z.record(id, text),
  examples: z.record(id, z.strictObject({ prompt: text, steps: z.array(text).min(2) })).default({}),
  misconceptions: z.record(id, text).default({}),
  items: z.record(id, z.strictObject({
    prompt: text,
    hint: text.optional(),
    solution: text,
    options: z.record(id, text).optional(),
    steps: z.record(id, text).optional(),
    rubric: z.record(id, text).optional(),
  })),
})
/** A translation also records which version of the Portuguese text it matches. */
export const translationSchema = textSchema.extend({ matches: z.string() })

export const sourcesSchema = z.record(id, z.strictObject({ title: text, author: text, url: z.url(), accessed: date }))

/** An official exam item, copied without changes under its own terms. */
export const officialSchema = z.strictObject({
  id,
  exam: z.enum(['enem', 'fuvest', 'ita']),
  year: z.int().min(1998),
  booklet: text,
  question: z.int().positive(),
  url: z.url(),
  accessed: date,
  license: text,
  answer: z.enum(['A', 'B', 'C', 'D', 'E']),
  answer_source: z.url(),
  lang: z.string(),
  concepts: z.array(conceptId).min(1),
  text,
})

/** Evidence that somebody solved a concept again from a sheet without answers. */
export const reviewSchema = z.strictObject({
  content: z.string(),
  solver: text,
  date,
  /** True only for a solver who had never seen the answers. */
  independent: z.boolean(),
  /** Answers to versions 1 and 2 of every item that the app can check. Options are the letters on the sheet. */
  answers: z.record(id, z.array(z.union([z.number(), z.string(), z.array(z.number())]))),
  facts: z.boolean(),
  translation: z.boolean(),
})
export type Review = z.infer<typeof reviewSchema>
