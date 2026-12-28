import type { Entry, ProfileData, ProfileLibrary, ProfileStore, Profile } from './store.ts'

/** Keeps profiles until the page closes. */
export function createMemoryLibrary<Event extends Entry>(): ProfileLibrary<Event> {
  const profiles = new Map<string, Profile>()
  const stores = new Map<string, ProfileStore<Event>>()
  return {
    list: async () => structuredClone([...profiles.values()]),
    save: async (profile) => { profiles.set(profile.id, structuredClone(profile)) },
    open: async (id) => { if (!stores.has(id)) stores.set(id, createMemoryStore()); return stores.get(id)! },
    remove: async (id) => { profiles.delete(id); stores.delete(id) },
  }
}

function createMemoryStore<Event extends Entry>(): ProfileStore<Event> {
  const events = new Map<string, Event>()
  const data: Omit<ProfileData<Event>, 'events'> = { settings: {}, drafts: {} }
  let snapshot: unknown
  return {
    readAll: async () => structuredClone({ events: [...events.values()], ...data }),
    async merge(added) {
      // Copied first, so that a value that cannot be stored changes nothing.
      const { events: list = [], settings = {}, drafts = {} } = structuredClone(added)
      for (const event of list) if (!events.has(event.id)) events.set(event.id, event)
      for (const [kind, values] of [['settings', settings], ['drafts', drafts]] as const) {
        for (const [key, saved] of Object.entries(values)) if (saved.at >= (data[kind][key]?.at ?? -Infinity)) data[kind][key] = saved
      }
    },
    readSnapshot: async () => structuredClone(snapshot),
    writeSnapshot: async (next) => { snapshot = structuredClone(next) },
    close() {},
  }
}
