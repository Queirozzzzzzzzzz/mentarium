/**
 * Reads the markup of content files:
 *   \( … \)     formula inside a sentence       \[ … \]    formula on its own line
 *   [[name]]    value of a parameter            [[1.5]]    a number, written as each language expects
 *   **…**       strong                          *…*        emphasis
 * and of whole lines, which are otherwise paragraphs:
 *   - …         item of a list                  | … | … |  row of a table, whose first row is its header
 *   {{name}}    a figure
 */
import { formatNumber, formatReais, type Locale } from '../i18n/index.ts'
import type { Shown } from '../knowledge/content.ts'
import { units } from '../knowledge/units.ts'

export type Piece = { type: 'text' | 'strong' | 'emphasis' | 'math' | 'display'; value: string }

export const placeholder = /\[\[([^\][]+)\]\]/g

export function showNumber(value: number, shown: Shown, locale: Locale): string {
  const digits = shown.format === 'fixed1' ? 1 : shown.format === 'fixed2' ? 2 : undefined
  const text = shown.format === 'brl' ? formatReais(value, locale)
    : digits === undefined ? formatNumber(Number(value.toPrecision(12)), locale, { maximumFractionDigits: 10 })
      : formatNumber(value, locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })
  const signed = text.replace('-', '\u2212')
  if (!shown.unit) return signed
  return shown.unit === 'percent' ? `${signed}%` : `${signed}\u00a0${units[shown.unit].symbol}`
}

/** Separators in braces keep LaTeX from adding space after them. */
const forMath = (text: string) => text.replace(/[.,]/g, '{$&}').replaceAll('\u2212', '-').replace(/R\$\s*/, '\\text{R\\$}\\,').replace(/\u00a0(.+)$/, '\\,\\text{$1}').replace('%', '\\%')

export const figureLine = /^\{\{([a-z0-9-]+)\}\}$/
/** Inside the drawing of a figure: a label, written in the text files. */
export const figureLabel = /\{([a-z0-9-]+)\}/

export type Block = { type: 'paragraph' | 'figure'; value: string } | { type: 'list'; items: string[] } | { type: 'table'; rows: string[][] }
export function readBlocks(text: string): Block[] {
  const blocks: Block[] = []
  for (const line of text.split('\n').map((line) => line.trim()).filter(Boolean)) {
    const last = blocks.at(-1), figure = figureLine.exec(line)?.[1]
    if (figure !== undefined) blocks.push({ type: 'figure', value: figure })
    else if (line.startsWith('- ')) { if (last?.type === 'list') last.items.push(line.slice(2)); else blocks.push({ type: 'list', items: [line.slice(2)] }) }
    else if (line.startsWith('| ') && line.endsWith(' |')) {
      const row = line.slice(2, -2).split(' | ').map((cell) => cell.trim())
      if (last?.type === 'table') last.rows.push(row); else blocks.push({ type: 'table', rows: [row] })
    } else blocks.push({ type: 'paragraph', value: line })
  }
  return blocks
}

export function readText(text: string, values: Readonly<Record<string, number>>, shown: Readonly<Record<string, Shown>>, locale: Locale): Piece[] {
  const fill = (part: string, math: boolean) => part.replace(placeholder, (_, name: string) => {
    const literal = /^-?\d+(?:\.(\d+))?$/.exec(name)
    const written = literal
      ? formatNumber(Number(name), locale, { minimumFractionDigits: literal[1]?.length ?? 0, maximumFractionDigits: 20 }).replace('-', '\u2212')
      : showNumber(values[name]!, shown[name]!, locale)
    return math ? forMath(written) : written
  })
  return text.split(/(\\\([^]*?\\\)|\\\[[^]*?\\\]|\*\*[^*]+\*\*|\*[^*\s][^*]*\*)/).filter((part) => part !== '').map((part): Piece => {
    if (part.startsWith('\\(') && part.endsWith('\\)')) return { type: 'math', value: fill(part.slice(2, -2), true) }
    if (part.startsWith('\\[') && part.endsWith('\\]')) return { type: 'display', value: fill(part.slice(2, -2), true) }
    if (part.startsWith('**')) return { type: 'strong', value: fill(part.slice(2, -2), false) }
    if (/^\*[^*]/.test(part) && part.length > 2) return { type: 'emphasis', value: fill(part.slice(1, -1), false) }
    return { type: 'text', value: fill(part, false) }
  })
}
