export const locales = ['en-US', 'pt-BR'] as const
export type Locale = (typeof locales)[number]
export const fallbackLocale: Locale = 'en-US'

export function isLocale(value: unknown): value is Locale {
  return locales.includes(value as Locale)
}

/** First supported entry in the browser's list, matched by base language. */
export function detectLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0]
    const match = locales.find((locale) => locale.toLowerCase().split('-')[0] === language)
    if (match) return match
  }
  return fallbackLocale
}
