/** Everything around the open profile: which one it is, the others, and moving them between devices. No screens. */
import { isStudyEvent, type StudyEvent } from '../core/events.ts'
import { readProfileFile, writeProfileFile, type FileProblem, type ProfileFile } from '../persistence/backup.ts'
import { NewerDataError, type Profile, type ProfileLibrary, type ProfileStore } from '../persistence/store.ts'
import type { Content } from './content.ts'
import { Student } from './student.ts'

const appName = 'mentarium'

/** Files that only this app can see. */
export interface PrivateFiles {
  list(): Promise<string[]>
  read(name: string): Promise<string>
  write(name: string, text: string): Promise<void>
  remove(name: string): Promise<void>
}

export interface ProfilesParts {
  library: ProfileLibrary<StudyEvent>
  content: Content
  now: () => number
  utcOffset: (at: number) => number
  /** See src/platform/lock.ts. */
  hold: (name: string, take: boolean, lost: () => void) => Promise<(() => void) | undefined>
  /** Where automatic backups go, if the platform has such a place. */
  files?: PrivateFiles | undefined
  /** Preferences from before profiles existed. The first profile receives them. */
  earlier?: unknown
}

export type Screen =
  | { at: 'home'; student: Student }
  /** Choosing who studies. */
  | { at: 'profiles' }
  /** The profile is open in another window. */
  | { at: 'elsewhere'; profile: Profile }
  /** The profile exists but cannot be opened. `backup` can replace it. */
  | { at: 'unreadable'; profile: Profile; backup: string | undefined }
  /** A newer version of the app wrote this data. */
  | { at: 'newer' }

/** Something the student should know, shown on the home screen. */
export type Notice = { kind: 'restored'; from: number } | { kind: 'lost' }
export type ReadFile = ProfileFile<StudyEvent> & { known: boolean }

const keptBackups = 3
/** `<profile>.<time>.json`. Profile ids contain no dot. */
const backupTime = (name: string) => Number(name.split('.')[1])
const profileOf = (name: string) => name.split('.')[0]!

export class Profiles {
  /** The one used last comes first. */
  list: Profile[] = []
  screen: Screen = { at: 'profiles' }
  notice: Notice | undefined
  version = 0
  private parts: ProfilesParts
  private listeners = new Set<() => void>()
  private release: (() => void) | undefined

  constructor(parts: ProfilesParts) { this.parts = parts }
  subscribe = (listener: () => void): (() => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private changed() { this.version++; for (const listener of this.listeners) listener() }
  private show(screen: Screen) { this.screen = screen; this.changed() }
  private async refresh() { this.list = (await this.parts.library.list()).sort((a, b) => b.usedAt - a.usedAt) }

  /** With one profile, or none yet, there is nothing to choose. `name` is for a first profile. */
  async start(name: string): Promise<void> {
    try {
      await this.refresh()
      if (this.list.length === 0) await this.restoreAll()
      if (this.list.length === 0) await this.create(name)
      else if (this.list.length === 1) await this.open(this.list[0]!.id)
      else this.show({ at: 'profiles' })
    } catch (error) {
      if (!(error instanceof NewerDataError)) throw error
      this.show({ at: 'newer' })
    }
  }

  async create(name: string): Promise<void> {
    const now = this.parts.now(), profile: Profile = { id: crypto.randomUUID(), name, device: crypto.randomUUID(), createdAt: now, usedAt: now, events: 0 }
    const store = await this.parts.library.open(profile.id)
    if (this.list.length === 0 && this.parts.earlier) await store.merge({ settings: { preferences: { value: this.parts.earlier, at: now } } })
    store.close()
    await this.parts.library.save(profile)
    await this.refresh()
    await this.open(profile.id)
  }

  /** `take` moves the profile here from another window. */
  async open(id: string, take = false): Promise<void> {
    await this.leave()
    let profile = this.list.find((other) => other.id === id)
    if (!profile) return
    const release = await this.parts.hold(`${appName}-${id}`, take, () => { this.lost(id) })
    if (!release) { this.show({ at: 'elsewhere', profile }); return }
    this.release = release
    let store: ProfileStore<StudyEvent>, empty: boolean
    try {
      store = await this.parts.library.open(id)
      empty = profile.events > 0 && (await store.readAll()).events.length === 0
    } catch (error) {
      this.release?.(); this.release = undefined
      if (error instanceof NewerDataError) this.show({ at: 'newer' })
      else this.show({ at: 'unreadable', profile, backup: (await this.backupsOf(id))[0] })
      return
    }
    if (empty) {
      // Something deleted the study data but not the list of profiles.
      profile = { ...profile, device: crypto.randomUUID(), events: 0 }
      this.notice = { kind: 'lost' }
      for (const name of await this.backupsOf(id)) {
        const file = await this.readBackup(name)
        if (!file) continue
        await store.merge(file)
        profile.events = file.events.length
        this.notice = { kind: 'restored', from: file.exportedAt }
        break
      }
    }
    profile = { ...profile, usedAt: this.parts.now() }
    await this.parts.library.save(profile)
    const { content, now, utcOffset } = this.parts
    const student = await Student.open({ profile, store, content, now, utcOffset, rested: (rested, ended) => this.rested(rested, store, ended) })
    await this.refresh()
    this.show({ at: 'home', student })
  }
  private lost(id: string) {
    if (this.screen.at !== 'home' || this.screen.student.profile.id !== id) return
    const { student } = this.screen
    this.release = undefined
    student.abandon()
    this.show({ at: 'elsewhere', profile: student.profile })
  }
  private async leave() {
    if (this.screen.at === 'home') await this.screen.student.close()
    this.release?.()
    this.release = undefined
  }
  async choose(): Promise<void> {
    await this.leave()
    await this.refresh()
    this.show({ at: 'profiles' })
  }
  dismissNotice(): void { this.notice = undefined; this.changed() }

  async rename(student: Student, name: string): Promise<void> {
    student.rename(name)
    await this.parts.library.save(student.profile)
    await this.refresh()
    this.changed()
  }
  /** Deletes the open profile, all its data and its automatic backups. */
  async remove(student: Student): Promise<void> {
    const { id } = student.profile
    await this.leave()
    await this.parts.library.remove(id)
    for (const name of await this.backupsOf(id)) await this.parts.files?.remove(name)
    await this.refresh()
    this.show({ at: 'profiles' })
  }

  // Files.

  async exportFile(student: Student): Promise<{ name: string; text: string }> {
    const now = this.parts.now(), store = await this.parts.library.open(student.profile.id)
    const text = writeProfileFile(appName, student.profile, await store.readAll(), now)
    store.close()
    // `.gitignore` blocks this pattern.
    return { name: `${appName}-backup-${new Date(now).toISOString().slice(0, 10)}.json`, text }
  }
  /** Checks a file and tells what it holds. Nothing changes yet. */
  readFile(text: string): ReadFile | { problem: FileProblem } {
    const file = readProfileFile(appName, text, isStudyEvent)
    return 'problem' in file ? file : { ...file, known: this.list.some(({ id }) => id === file.profile.id) }
  }
  /** Adds the file to the profile it came from, or makes a new profile, and opens it. */
  async importFile(file: ProfileFile<StudyEvent>): Promise<void> {
    const before = this.screen
    await this.leave()
    try { await this.add(file) } catch (error) {
      if (before.at === 'home') await this.open(before.student.profile.id)
      throw error
    }
    await this.refresh()
    await this.open(file.profile.id)
  }
  private async add(file: ProfileFile<StudyEvent>): Promise<void> {
    const { library, now } = this.parts, known = this.list.find(({ id }) => id === file.profile.id)
    const store = await library.open(file.profile.id)
    try {
      await store.merge(file)
      const { length } = (await store.readAll()).events
      await library.save({ ...(known ?? { ...file.profile, device: crypto.randomUUID(), usedAt: now() }), events: length })
    } finally { store.close() }
  }

  // Automatic backups, for when the system deletes the database.

  private async rested(profile: Profile, store: ProfileStore<StudyEvent>, ended: boolean): Promise<void> {
    await this.parts.library.save(profile)
    const { files } = this.parts
    if (!files || !ended) return
    const now = this.parts.now()
    await files.write(`${profile.id}.${now}.json`, writeProfileFile(appName, profile, await store.readAll(), now))
    for (const name of (await this.backupsOf(profile.id)).slice(keptBackups)) await files.remove(name)
  }
  /** Newest first. */
  private async backupsOf(id: string): Promise<string[]> {
    try { return ((await this.parts.files?.list()) ?? []).filter((name) => profileOf(name) === id && backupTime(name) > 0).sort((a, b) => backupTime(b) - backupTime(a)) } catch { return [] }
  }
  private async readBackup(name: string): Promise<ProfileFile<StudyEvent> | undefined> {
    try {
      const file = readProfileFile(appName, await this.parts.files!.read(name), isStudyEvent)
      return 'problem' in file ? undefined : file
    } catch { return undefined }
  }
  /** The whole library is gone, but its backups are not. */
  private async restoreAll(): Promise<void> {
    const names = await this.parts.files?.list().catch(() => []) ?? []
    for (const id of new Set(names.map(profileOf))) for (const name of await this.backupsOf(id)) {
      const file = await this.readBackup(name)
      if (!file) continue
      await this.add(file)
      this.notice = { kind: 'restored', from: file.exportedAt }
      break
    }
    await this.refresh()
  }
  /** Replaces a profile that cannot be read. Only after the student agreed. */
  async replace(profile: Profile, backup: string): Promise<void> {
    const file = await this.readBackup(backup)
    if (!file) return
    await this.parts.library.remove(profile.id)
    await this.refresh()
    await this.add(file)
    await this.refresh()
    this.notice = { kind: 'restored', from: file.exportedAt }
    await this.open(profile.id)
  }
}
