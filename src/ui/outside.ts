/** Addresses outside the app. Nothing here is ever loaded by the app: they only open when the student taps a link. */

export const searchPlaces = {
  youtube: { name: 'YouTube', address: (words: string) => `https://www.youtube.com/results?${new URLSearchParams({ search_query: words })}` },
  google: { name: 'Google', address: (words: string) => `https://www.google.com/search?${new URLSearchParams({ q: words })}` },
} as const

/** A new issue in the public repository, filled in. The student reads it, and decides whether to send it. */
export const reportAddress = (title: string, body: string): string => `https://github.com/Queirozzzzzzzzzz/mentarium/issues/new?${new URLSearchParams({ title, body })}`
