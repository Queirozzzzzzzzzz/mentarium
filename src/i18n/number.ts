import type { Locale } from './locale.ts'

const separators: Record<Locale, { group: string; decimal: string }> = {
  'en-US': { group: ',', decimal: '.' },
  'pt-BR': { group: '.', decimal: ',' },
}

/**
 * Reads a number as typed in the given language. Returns null when it is not
 * a well-formed number there, so "1.50" is rejected in pt-BR instead of
 * silently becoming 150.
 */
export function parseNumber(input: string, locale: Locale): number | null {
  const { group, decimal } = separators[locale]
  const text = input.trim().replace(/[−–]/g, '-')
  const g = `\\${group}`
  const d = `\\${decimal}`
  const pattern = new RegExp(`^[+-]?(?:\\d{1,3}(?:${g}\\d{3})+|\\d+)?(?:${d}\\d+)?$`)
  if (!/\d/.test(text) || !pattern.test(text)) return null
  return Number(text.replaceAll(group, '').replace(decimal, '.'))
}

export function formatNumber(value: number, locale: Locale, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(locale, options).format(value)
}

/** Brazilian context stays Brazilian: the currency is always the real. */
export function formatReais(value: number, locale: Locale): string {
  return formatNumber(value, locale, { style: 'currency', currency: 'BRL' })
}

/** A day, as "5 de janeiro de 2027". */
export function formatDate(at: number, locale: Locale, options: Intl.DateTimeFormatOptions = { dateStyle: 'long' }): string {
  return new Intl.DateTimeFormat(locale, options).format(at)
}
