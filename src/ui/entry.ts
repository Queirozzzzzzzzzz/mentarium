import { evaluate } from '../exercises/expression.ts'
import { parseNumber, type Locale } from '../i18n/index.ts'

/**
 * Reads a number the way a student writes one: `-3`, `1/2`, `2^10`, `√2`, `(1+√5)/2`. Numbers follow the language,
 * so `1,5` is one and a half in Portuguese and not a number in English. Returns null when it cannot be read.
 */
export function readEntry(text: string, locale: Locale): number | null {
  const plain = text.replace(/\s+/g, '').replace(/[−–]/g, '-')
  // `1 1/2` could mean two things.
  if (!/^[-+*/^().,\d²³×·÷√]+$/.test(plain) || /\d\s+\d/.test(text)) return null
  const simple = parseNumber(plain, locale)
  if (simple !== null) return simple
  let readable = true
  const expression = plain
    .replace(/²/g, '^2').replace(/³/g, '^3').replace(/[×·]/g, '*').replace(/÷/g, '/')
    .replace(/[\d.,]+/g, (part) => {
      const value = parseNumber(part, locale)
      if (value === null) readable = false
      // Never in the form 1e21, which would read as something else.
      return value === null || value >= 1e15 ? (readable = false, '0') : `<${value.toLocaleString('en-US', { useGrouping: false, maximumFractionDigits: 20 })}>`
    })
    .replace(/([>)])(?=√)/g, '$1*')
    .replace(/√(?=<([^>]+)>)<[^>]+>/g, 'sqrt($1)').replace(/√(?=\()/g, 'sqrt')
    .replace(/[<>]/g, '')
  if (!readable) return null
  try {
    const value = evaluate(expression, {})
    return Number.isFinite(value) ? value : null
  } catch { return null }
}
