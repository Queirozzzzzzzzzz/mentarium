/** The shape of compiled content. The Zod schema in tools/content/schema.ts produces it and is the authority. */
import type { UnitId } from './units.ts'

export const levels = ['foundation', 'enem', 'enem_advanced', 'fuvest', 'ita'] as const
export type Level = (typeof levels)[number]
export const areas = ['matematica', 'fisica', 'quimica', 'biologia', 'historia', 'geografia', 'filosofia', 'sociologia', 'portugues', 'literatura', 'ingles', 'espanhol', 'redacao'] as const
export type Area = (typeof areas)[number]
export const statuses = ['draft', 'machine_checked', 'cross_checked', 'human_reviewed'] as const
export type Status = (typeof statuses)[number]
export const numberFormats = ['number', 'brl', 'fixed1', 'fixed2'] as const
export type NumberFormat = (typeof numberFormats)[number]
export const contentLocales = ['pt-BR', 'en-US'] as const
export type ContentLocale = (typeof contentLocales)[number]

export interface Shown { format: NumberFormat; unit?: UnitId | undefined }
export type Param = Shown & ({ in: number[] } | { from: number; to: number; step: number })
export interface Derived extends Shown { value: string }
export interface WrongAnswer { value: string; misconception?: string | undefined }
export interface NumericAnswer { answer: string; decimals: number; rounded: boolean; bounds: [number, number]; unit?: UnitId | undefined; wrong: WrongAnswer[] }
export interface Option { id: string; correct: boolean; value?: string | undefined; format: NumberFormat; unit?: UnitId | undefined; misconception?: string | undefined }

interface ItemBase {
  id: string
  family: string
  objective: string
  level: Level
  context: 'familiar' | 'unfamiliar'
  params: Record<string, Param>
  let: Record<string, Derived>
  where: string[]
  uses: string[]
  passage?: string | undefined
  minutes: number
}
export type Item = ItemBase & (
  | ({ type: 'numeric' } & NumericAnswer)
  | { type: 'choice'; options: Option[] }
  | { type: 'multistep'; steps: ({ id: string } & NumericAnswer)[] }
  | { type: 'open' | 'essay'; rubric: string[] }
)

export interface ConceptStructure {
  /** 1.1 requires a complete lesson. Both are read. */
  format: '1.0' | '1.1'
  id: string
  area: Area
  license: 'CC-BY-SA-4.0'
  status: Status
  minutes: number
  prerequisites: { id: string; level: Level }[]
  objectives: string[]
  relevance: Partial<Record<'enem' | 'fuvest' | 'ita', { value: number; basis: string }>>
  matrix: string[]
  /** `level` is for text that only matters from that level on. `minutes` is worked out from the length of the text when the content is packaged. */
  explanations: { id: string; kind: 'intuition' | 'precise' | 'alternative'; level?: Level | undefined; minutes?: number | undefined }[]
  examples: { id: string; level: Level; minutes?: number | undefined }[]
  misconceptions: { id: string; repair: string }[]
  /** Drawings. `size` is the width and height of the coordinates used in `svg`, where `{name}` stands for a label of the text files. */
  figures?: Record<string, { size: [number, number]; svg: string }> | undefined
  passages: Record<string, { lang: string; source: string; text: string }>
  items: Item[]
  sources: string[]
}

/** A solution is one text, or a list of steps. `why` says why each wrong option is wrong. */
export interface ItemText { prompt: string; hint?: string | undefined; solution: string | string[]; why?: Record<string, string> | undefined; options?: Record<string, string> | undefined; steps?: Record<string, string> | undefined; rubric?: Record<string, string> | undefined }
/** What to look for outside, for one level. Each language has its own words. */
export interface SearchWords { youtube: string[]; google: string[] }
export interface FigureText { caption: string; /** For who cannot see it. */ description: string; labels?: Record<string, string> | undefined }
export interface ConceptText {
  title: string
  objectives: Record<string, string>
  explanations: Record<string, string>
  examples: Record<string, { prompt: string; steps: string[] }>
  /** Format 1.0 only names the mistake. */
  misconceptions: Record<string, string | { mistake: string; fix: string }>
  figures?: Record<string, FigureText> | undefined
  search?: Partial<Record<Level, SearchWords>> | undefined
  items: Record<string, ItemText>
}

export type Concept = ConceptStructure & { text: Record<ContentLocale, ConceptText> }
export interface Source { title: string; author: string; url: string; accessed: string }
export interface Pack { format: '1.0'; area: Area; sources: Record<string, Source>; concepts: Concept[] }

/** What the engine needs to know about a concept: its logic, never its text. */
export type ConceptLogic = Pick<ConceptStructure, 'id' | 'area' | 'minutes' | 'prerequisites' | 'relevance' | 'explanations' | 'examples' | 'misconceptions' | 'items'>
/** Everything about every published concept except its text, which stays in the pack of its area until needed. */
export interface ContentIndex { format: '1.0'; version: string; concepts: ConceptLogic[]; titles: Record<string, Record<ContentLocale, string>> }
