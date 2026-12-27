/**
 * Reads the markup of content files:
 *   \( … \)     formula inside a sentence       \[ … \]    formula on its own line
 *   [[name]]    value of a parameter            [[1.5]]    a number, written as each language expects
 *   **…**       strong                          *…*        emphasis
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
