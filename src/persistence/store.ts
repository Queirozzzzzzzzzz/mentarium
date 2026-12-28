/**
 * Where student profiles live. The app uses only these interfaces. `indexeddb.ts` is the real implementation,
 * and `memory.ts` is for tests and for browsers that block storage. Both pass the checks in tests/shared/storage.ts.
 */

/** Anything with a unique id. What the events mean is up to the app. */
export interface Entry { id: string }
/** The newest value wins when profiles are merged. */
export interface Saved { value: unknown; /** Milliseconds since 1970. */ at: number }
export type Values = Record<string, Saved>
export const kinds = ['settings', 'drafts'] as const
export type Kind = (typeof kinds)[number]

export interface ProfileData<Event extends Entry> { events: Event[]; settings: Values; drafts: Values }

/** One student's data. Each profile has its own database, so profiles cannot mix. */
export interface ProfileStore<Event extends Entry> {
  readAll(): Promise<ProfileData<Event>>
  /** Adds everything or nothing. Events with a known id are ignored, so adding twice changes nothing. */
  merge(data: Partial<ProfileData<Event>>): Promise<void>
  /** Something computed from the events, kept only to start faster. Losing it loses nothing. */
  readSnapshot(): Promise<unknown>
  writeSnapshot(snapshot: unknown): Promise<void>
  close(): void
}

export interface Profile {
  id: string
  name: string
  /** Starts the ids of the events added here. New for each copy of a profile, so that two copies never give one id to different events. */
  device: string
  createdAt: number
  usedAt: number
  /** How many events it had when last closed. If its database has none, something deleted it. */
  events: number
}

export interface ProfileLibrary<Event extends Entry> {
  list(): Promise<Profile[]>
  save(profile: Profile): Promise<void>
  open(id: string): Promise<ProfileStore<Event>>
  /** Deletes the profile and all its data. */
  remove(id: string): Promise<void>
}

/** The data was written by a newer version of the app. It is left untouched. */
export class NewerDataError extends Error {}
