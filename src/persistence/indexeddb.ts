import { deleteDB, openDB, type DBSchema, type IDBPDatabase, type OpenDBCallbacks } from 'idb'
import { kinds, NewerDataError, type Entry, type Profile, type ProfileLibrary, type ProfileStore, type Saved, type Values } from './store.ts'

interface AppSchema extends DBSchema {
  profiles: { key: string; value: Profile }
}
interface ProfileSchema extends DBSchema {
  events: { key: string; value: Entry }
  settings: { key: string; value: Saved }
  drafts: { key: string; value: Saved }
  snapshots: { key: string; value: unknown }
}

/**
 * Raise a version only together with a step in `upgrade`, and add a fixture of the old version to the tests.
 * Each step runs in one transaction: if it fails, the browser keeps the old data as it was.
 */
export const versions = { app: 1, profile: 1 }

async function open<Schema extends DBSchema>(name: string, version: number, upgrade: NonNullable<OpenDBCallbacks<Schema>['upgrade']>): Promise<IDBPDatabase<Schema>> {
  try {
    const database: IDBPDatabase<Schema> = await openDB<Schema>(name, version, { upgrade, blocking: () => { database.close() } })
    return database
  } catch (error) {
    if (error instanceof DOMException && error.name === 'VersionError') throw new NewerDataError(name)
    throw error
  }
}

/** `prefix` starts the name of every database: `<prefix>-app` and one `<prefix>-profile-<id>` per student. */
export function createIndexedDbLibrary<Event extends Entry>(prefix: string): ProfileLibrary<Event> {
  const nameOf = (id: string) => `${prefix}-profile-${id}`
  const app = open<AppSchema>(`${prefix}-app`, versions.app, (database, from) => {
    if (from < 1) database.createObjectStore('profiles', { keyPath: 'id' })
  })
  // Whoever uses it first sees the error. This only avoids a second report.
  app.catch(() => {})
  return {
    list: async () => (await app).getAll('profiles'),
    save: async (profile) => { await (await app).put('profiles', profile) },
    open: async (id) => createStore<Event>(await open<ProfileSchema>(nameOf(id), versions.profile, (database, from) => {
      if (from < 1) {
        database.createObjectStore('events', { keyPath: 'id' })
        for (const store of ['settings', 'drafts', 'snapshots'] as const) database.createObjectStore(store)
      }
    })),
    async remove(id) {
      // The list goes first: a leftover database is harmless, while a listed profile without data looks like a loss.
      await (await app).delete('profiles', id)
      await deleteDB(nameOf(id))
    },
  }
}

function createStore<Event extends Entry>(database: IDBPDatabase<ProfileSchema>): ProfileStore<Event> {
  return {
    async readAll() {
      const transaction = database.transaction(['events', ...kinds])
      const values = async (kind: (typeof kinds)[number]): Promise<Values> => {
        const store = transaction.objectStore(kind), [keys, list] = await Promise.all([store.getAllKeys(), store.getAll()])
        return Object.fromEntries(keys.map((key, i) => [key, list[i]!]))
      }
      const [events, settings, drafts] = await Promise.all([transaction.objectStore('events').getAll() as Promise<Event[]>, values('settings'), values('drafts')])
      return { events, settings, drafts }
    },
    async merge({ events = [], ...values }) {
      const transaction = database.transaction(['events', ...kinds], 'readwrite', { durability: 'strict' })
      const work = async () => {
        const store = transaction.objectStore('events'), known = events.length > 100 ? new Set(await store.getAllKeys()) : undefined
        await Promise.all(events.map(async (event) => { if (!(known ? known.has(event.id) : await store.getKey(event.id))) await store.put(event) }))
        for (const kind of kinds) for (const [key, saved] of Object.entries(values[kind] ?? {})) {
          const old = await transaction.objectStore(kind).get(key)
          if (saved.at >= (old?.at ?? -Infinity)) await transaction.objectStore(kind).put(saved, key)
        }
      }
      try { await work() } catch (error) {
        try { transaction.abort() } catch { /* It already failed by itself. */ }
        await transaction.done.catch(() => {})
        throw error
      }
      await transaction.done
    },
    readSnapshot: () => database.get('snapshots', 'latest'),
    writeSnapshot: async (snapshot) => { await database.put('snapshots', snapshot, 'latest') },
    close: () => { database.close() },
  }
}
