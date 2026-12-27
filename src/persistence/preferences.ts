/**
 * Preferences of one student profile. Phase 4 adds an implementation backed by
 * the profile's own database; the interface and its users stay the same.
 */
export interface Preferences {
  /** null follows the browser. */
  locale: string | null
  style: 'modern' | 'aero'
  theme: 'auto' | 'light' | 'dark'
  animations: boolean
}

export interface PreferenceStore {
  read(): Preferences
  write(preferences: Preferences): void
}

export const defaultPreferences: Preferences = { locale: null, style: 'modern', theme: 'auto', animations: true }

export function createBrowserPreferenceStore(storage: Pick<Storage, 'getItem' | 'setItem'>, key: string): PreferenceStore {
  return {
    read() {
      try {
        return sanitize(JSON.parse(storage.getItem(key) ?? '{}'))
      } catch {
        return defaultPreferences
      }
    },
    write(preferences) {
      try {
        storage.setItem(key, JSON.stringify(preferences))
      } catch {
        // Storage can be blocked or full. The choice still applies to this visit.
      }
    },
  }
}

function sanitize(value: unknown): Preferences {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Preferences, unknown>>
  return {
    locale: typeof raw.locale === 'string' ? raw.locale : defaultPreferences.locale,
    style: raw.style === 'aero' ? raw.style : defaultPreferences.style,
    theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : defaultPreferences.theme,
    animations: typeof raw.animations === 'boolean' ? raw.animations : defaultPreferences.animations,
  }
}
