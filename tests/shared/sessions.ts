/** Puts a profile in a chosen situation, and looks at what it stores. The functions run inside the page, so they use nothing from outside. */
import { eventId, type Activity, type StudyEvent } from '../../src/core/events.ts'

/** A session that stopped at this activity, after studying for some time. */
export function sessionAt(activity: Partial<Activity> & Pick<Activity, 'concept'>, { at = Date.now(), spent = 0, utcOffsetMinutes = -new Date().getTimezoneOffset(), device = 'test' } = {}): StudyEvent[] {
  const base = { at, schema: 1 as const }
  return [
    { ...base, id: eventId(device, 1), type: 'session_started', session: eventId(device, 1), utcOffsetMinutes, engine: 'test', content: 'test' },
    { ...base, id: eventId(device, 2), type: 'session_paused', activeMs: spent },
    { ...base, id: eventId(device, 3), type: 'activity_presented', activity: { kind: 'exercise', level: 'enem', seed: 7, why: 'practise', terms: { exam: 0, retention: 0, information: 0, depth: 0, minutes: 2, fit: 1 }, ...activity } },
  ]
}

/** Adds events to the only profile of this browser. */
export async function addEvents(events: StudyEvent[]): Promise<void> {
  const name = (await indexedDB.databases()).find((database) => database.name!.startsWith('mentarium-profile-'))!.name!
  const database = await new Promise<IDBDatabase>((resolve, reject) => { const request = indexedDB.open(name); request.onsuccess = () => { resolve(request.result) }; request.onerror = () => { reject(request.error!) } })
  const transaction = database.transaction('events', 'readwrite')
  for (const event of events) transaction.objectStore('events').put(event)
  await new Promise((resolve) => { transaction.oncomplete = resolve })
  database.close()
}

/** The events of every profile, by the name of its database. */
export async function readEvents(): Promise<Record<string, StudyEvent[]>> {
  const all: Record<string, StudyEvent[]> = {}
  for (const { name } of await indexedDB.databases()) {
    if (!name!.startsWith('mentarium-profile-')) continue
    const database = await new Promise<IDBDatabase>((resolve) => { const request = indexedDB.open(name!); request.onsuccess = () => { resolve(request.result) } })
    all[name!] = await new Promise((resolve) => { const request = database.transaction('events').objectStore('events').getAll(); request.onsuccess = () => { resolve(request.result as StudyEvent[]) } })
    database.close()
  }
  return all
}
