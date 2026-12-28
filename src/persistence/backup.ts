/** One profile as a file. It holds personal data and is not encrypted. */
import type { Entry, Profile, ProfileData, Saved, Values } from './store.ts'

export interface ProfileFile<Event extends Entry> extends ProfileData<Event> { app: string; format: 1; exportedAt: number; profile: Pick<Profile, 'id' | 'name' | 'createdAt'> }
export type FileProblem = 'unreadable' | 'other-app' | 'newer' | 'damaged'

export function writeProfileFile<Event extends Entry>(app: string, { id, name, createdAt }: Profile, data: ProfileData<Event>, now: number): string {
  return JSON.stringify({ app, format: 1, exportedAt: now, profile: { id, name, createdAt }, ...data } satisfies ProfileFile<Event>)
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isSaved = (value: unknown): value is Saved => isObject(value) && 'value' in value && Number.isFinite(value['at'])
const isValues = (value: unknown): value is Values => isObject(value) && Object.values(value).every(isSaved)

/** Checks everything before anything is changed. */
export function readProfileFile<Event extends Entry>(app: string, text: string, isEvent: (value: unknown) => value is Event): ProfileFile<Event> | { problem: FileProblem } {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { return { problem: 'unreadable' } }
  if (!isObject(raw) || raw['app'] !== app) return { problem: 'other-app' }
  if (typeof raw['format'] === 'number' && raw['format'] > 1) return { problem: 'newer' }
  const { format, exportedAt, profile, events, settings, drafts } = raw
  if (format !== 1 || !Number.isFinite(exportedAt) || !isObject(profile) || typeof profile['id'] !== 'string' || !/^[\w-]{8,64}$/.test(profile['id']) || typeof profile['name'] !== 'string' || !Number.isFinite(profile['createdAt'])
    || !Array.isArray(events) || !isValues(settings) || !isValues(drafts)) return { problem: 'damaged' }
  if (!events.every(isEvent)) return { problem: events.some((event) => isObject(event) && typeof event['schema'] === 'number' && event['schema'] > 1) ? 'newer' : 'damaged' }
  return { app, format, exportedAt: exportedAt as number, profile: { id: profile['id'], name: profile['name'].slice(0, 40), createdAt: profile['createdAt'] as number }, events, settings, drafts }
}
