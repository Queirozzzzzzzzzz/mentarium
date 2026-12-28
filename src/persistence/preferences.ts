/** How one student likes the app to look and speak. Stored among the settings of their profile. */
export interface Preferences {
  /** null follows the browser. */
  locale: string | null
  style: 'modern' | 'aero'
  theme: 'auto' | 'light' | 'dark'
  animations: boolean
  /** The world and XP. Turning them off only hides them. */
  world: boolean
}

export const defaultPreferences: Preferences = { locale: null, style: 'modern', theme: 'auto', animations: true, world: true }

/** Accepts whatever was stored, and replaces what it does not understand. */
export function readPreferences(value: unknown): Preferences {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Partial<Record<keyof Preferences, unknown>>
  return {
    locale: typeof raw.locale === 'string' ? raw.locale : defaultPreferences.locale,
    style: raw.style === 'aero' ? raw.style : defaultPreferences.style,
    theme: raw.theme === 'light' || raw.theme === 'dark' ? raw.theme : defaultPreferences.theme,
    animations: typeof raw.animations === 'boolean' ? raw.animations : defaultPreferences.animations,
    world: typeof raw.world === 'boolean' ? raw.world : defaultPreferences.world,
  }
}
