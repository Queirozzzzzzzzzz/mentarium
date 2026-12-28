import { createIndexedDbLibrary } from '../../src/persistence/indexeddb.ts'
import { checkStorage } from './storage.ts'

/** Runs the shared checks on real databases, away from those of the app. */
export async function run(): Promise<string[]> {
  const prefix = `check-${crypto.randomUUID()}`, open = () => createIndexedDbLibrary<{ id: string; text: string }>(prefix)
  try { return await checkStorage(open(), async () => open()) } finally {
    for (const { name } of await indexedDB.databases()) if (name?.startsWith(prefix)) indexedDB.deleteDatabase(name)
  }
}
