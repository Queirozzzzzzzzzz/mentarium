import { beforeEach, describe, expect, test } from 'vitest'
import { Profiles, type PrivateFiles } from '../../../src/app/profiles.ts'
import type { Content } from '../../../src/app/content.ts'
import type { Student } from '../../../src/app/student.ts'
import type { StudyEvent } from '../../../src/core/events.ts'
import { day, minute } from '../../../src/core/time.ts'
import { buildGraph } from '../../../src/knowledge/graph.ts'
import { createMemoryLibrary } from '../../../src/persistence/memory.ts'
import { NewerDataError } from '../../../src/persistence/store.ts'
import { worldOf } from '../../../src/world/growth.ts'
import { all, concept, start } from '../engine/fixture.ts'

const concepts = ['a', 'b', 'c'].map((id) => concept(id, 'matematica', all))
const content: Content = { index: { format: '1.0', version: '1', concepts, titles: {} }, graph: buildGraph(concepts), lesson: () => Promise.reject(new Error('no text here')) }

/** Like the locks of a browser, shared by its windows. */
function locks() {
  const held = new Map<string, () => void>()
  return async (name: string, take: boolean, lost: () => void) => {
    if (held.has(name)) { if (!take) return undefined; held.get(name)!() }
    held.set(name, lost)
    return () => { if (held.get(name) === lost) held.delete(name) }
  }
}
function filesIn(map: Map<string, string>): PrivateFiles {
  return { list: async () => [...map.keys()], read: async (name) => map.get(name)!, write: async (name, text) => { map.set(name, text) }, remove: async (name) => { map.delete(name) } }
}
let now = start
beforeEach(() => { now = start })
const device = (files?: Map<string, string>, hold = locks(), library = createMemoryLibrary<StudyEvent>(), earlier?: unknown) => new Profiles({ library, content, now: () => now, utcOffset: () => -180, hold, files: files && filesIn(files), earlier })
const studentOf = (profiles: Profiles): Student => { if (profiles.screen.at !== 'home') throw new Error(`At ${profiles.screen.at}`); return profiles.screen.student }

/** Studies until the session ends, or for so many activities. */
async function studySome(student: Student, activities = Infinity) {
  await student.begin()
  for (let i = 0; i < activities && student.view.stage !== 'closed'; i++) {
    now += 2 * minute
    if (student.view.stage === 'activity' && student.view.activity.item) await student.answer(i, { correct: i % 3 > 0 })
    await student.next()
  }
}

describe('profiles', () => {
  test('the first visit opens the home screen without questions, with earlier preferences', async () => {
    const it = device(undefined, undefined, undefined, { style: 'aero', locale: 'en-US' })
    await it.start('Student')
    expect(it.list.map(({ name }) => name)).toEqual(['Student'])
    expect(studentOf(it).preferences).toMatchObject({ style: 'aero', locale: 'en-US' })
  })

  test('two students share nothing', async () => {
    const it = device()
    await it.start('One')
    await studySome(studentOf(it), 4)
    await studentOf(it).setPreferences({ ...studentOf(it).preferences, style: 'aero', locale: 'en-US' })
    studentOf(it).write({ text: '12' })
    const one = studentOf(it).profile.id, { events } = studentOf(it).study
    await it.create('Two')
    expect(studentOf(it).study.events).toEqual([])
    expect(studentOf(it).preferences.style).toBe('modern')
    expect(studentOf(it).input.text).toBe('')
    await studySome(studentOf(it), 2)
    await it.open(one)
    expect(studentOf(it).study.events.slice(0, events.length)).toEqual(events)
    expect(studentOf(it).preferences).toMatchObject({ style: 'aero', locale: 'en-US' })
    await it.choose()
    expect(it.screen.at).toBe('profiles')
    expect(it.list.map(({ name }) => name)).toEqual(['One', 'Two'])
  })

  test('renaming and deleting affect one profile', async () => {
    const files = new Map<string, string>(), it = device(files)
    await it.start('One')
    await studySome(studentOf(it))
    expect(files.size).toBe(1)
    await it.create('Two')
    await it.rename(studentOf(it), 'Second')
    expect(it.list.map(({ name }) => name)).toContain('Second')
    await it.open(it.list.find(({ name }) => name === 'One')!.id)
    await it.remove(studentOf(it))
    expect(it.screen.at).toBe('profiles')
    expect(it.list.map(({ name }) => name)).toEqual(['Second'])
    expect(files.size).toBe(0)
  })

  test('a second window waits, and can take over', async () => {
    const library = createMemoryLibrary<StudyEvent>(), hold = locks()
    const one = device(undefined, hold, library), two = device(undefined, hold, library)
    await one.start('Student'); await two.start('Student')
    expect(two.screen.at).toBe('elsewhere')
    const student = studentOf(one)
    await two.open(student.profile.id, true)
    expect(two.screen.at).toBe('home')
    expect(one.screen.at).toBe('elsewhere')
    await student.begin()
    expect(student.unsaved).toBe(true)
    expect(studentOf(two).study.events).toEqual([])
  })

  test('data of a newer version is left alone', async () => {
    const library = createMemoryLibrary<StudyEvent>()
    const it = device(undefined, undefined, { ...library, open: async () => { throw new NewerDataError() } })
    await library.save({ id: 'x-1', name: 'S', device: 'd', createdAt: 1, usedAt: 1, events: 3 })
    await it.start('S')
    expect(it.screen.at).toBe('newer')
  })
})

describe('moving a profile', () => {
  const move = async (from: Profiles, to: Profiles) => {
    const { name, text } = await from.exportFile(studentOf(from))
    expect(name).toMatch(/^mentarium-backup-\d{4}-\d\d-\d\d\.json$/)
    const file = to.readFile(text)
    if ('problem' in file) throw new Error(file.problem)
    await to.importFile(file)
    return file
  }

  test('there and back loses nothing, and doing it twice changes nothing', async () => {
    const web = device(), phone = device()
    await web.start('Ana'); await phone.start('Other')
    await studySome(studentOf(web), 5)
    await studentOf(web).setPreferences({ ...studentOf(web).preferences, theme: 'dark' })
    expect((await move(web, phone)).known).toBe(false)
    expect(phone.list).toHaveLength(2)
    expect(studentOf(phone).profile.name).toBe('Ana')
    expect(studentOf(phone).preferences.theme).toBe('dark')
    expect(studentOf(phone).study.state).toEqual(studentOf(web).study.state)
    now += day
    await studySome(studentOf(phone), 5)
    expect((await move(phone, web)).known).toBe(true)
    const { events, state } = studentOf(web).study
    expect(events).toEqual(studentOf(phone).study.events)
    expect(state).toEqual(studentOf(phone).study.state)
    await move(phone, web)
    expect(studentOf(web).study.events).toEqual(events)
    expect(web.list).toHaveLength(1)
  })

  test('two copies used apart are both kept', async () => {
    const web = device(), phone = device()
    await web.start('Ana'); await phone.start('Other')
    await studySome(studentOf(web), 3)
    await move(web, phone)
    now += day
    await studySome(studentOf(web), 3); await studySome(studentOf(phone), 3)
    const ids = [...studentOf(web).study.events, ...studentOf(phone).study.events].map(({ id }) => id)
    await move(phone, web); await move(web, phone)
    expect(studentOf(web).study.events.map(({ id }) => id)).toEqual(expect.arrayContaining(ids))
    expect(studentOf(web).study.events).toEqual(studentOf(phone).study.events)
    expect(studentOf(web).study.state).toEqual(studentOf(phone).study.state)
  })

  test('a copy brought back after deleting the profile does not reuse ids', async () => {
    const it = device()
    await it.start('Ana')
    await studySome(studentOf(it), 2)
    const old = it.readFile((await it.exportFile(studentOf(it))).text)
    await studySome(studentOf(it), 2)
    const later = studentOf(it).study.events.map(({ id }) => id)
    await it.remove(studentOf(it))
    if ('problem' in old) throw new Error(old.problem)
    await it.importFile(old)
    const { length } = studentOf(it).study.events
    now += day
    await studySome(studentOf(it), 2)
    expect(studentOf(it).study.events.slice(length).filter(({ id }) => later.includes(id))).toEqual([])
  })

  test('the world is the same on the other device, even what a later engine would no longer grant', async () => {
    const web = device(), phone = device()
    await web.start('Ana'); await phone.start('Other')
    for (let i = 0; i < 6; i++) { await studySome(studentOf(web)); now += day }
    const { growth } = studentOf(web)
    expect(growth.xp).toBeGreaterThan(0)
    expect(worldOf(growth.achievements).stage).toBeGreaterThan(1)
    await move(web, phone)
    expect(studentOf(phone).growth).toEqual(growth)

    // As if an earlier version had granted something that this one does not.
    const file = web.readFile((await web.exportFile(studentOf(web))).text)
    if ('problem' in file) throw new Error(file.problem)
    const earlier = { at: start, concept: 'a', level: 1 }
    await phone.importFile({ ...file, settings: { ...file.settings, 'achievement:region-fisica-3': { value: earlier, at: start }, 'achievement:stage-6': { value: 'damaged', at: start } } })
    await move(phone, web)
    expect(studentOf(web).growth).toEqual({ ...growth, achievements: { ...growth.achievements, 'region-fisica-3': earlier } })
  })

  test('a file that cannot be used says why and changes nothing', async () => {
    const it = device()
    await it.start('Ana')
    expect(it.readFile('nonsense')).toEqual({ problem: 'unreadable' })
    expect(it.list).toHaveLength(1)
  })
})

describe('automatic backups', () => {
  test('keep the last three sessions, and only of this profile', async () => {
    const files = new Map([['other.5.json', '{}']]), it = device(files)
    await it.start('Ana')
    for (let i = 0; i < 5; i++) { await studySome(studentOf(it)); now += day }
    expect([...files.keys()].filter((name) => name.startsWith(studentOf(it).profile.id))).toHaveLength(3)
    expect(files.has('other.5.json')).toBe(true)
  })

  test.each([['the database of the profile', false], ['everything', true]])('bring the profile back after the system deletes %s', async (_, everything) => {
    const files = new Map<string, string>(), library = createMemoryLibrary<StudyEvent>()
    const before = device(files, undefined, library)
    await before.start('Ana')
    await studySome(studentOf(before))
    const { events } = studentOf(before).study, { profile } = studentOf(before)
    await studentOf(before).close()
    await library.remove(profile.id)
    if (!everything) await library.save(profile)
    const after = device(files, undefined, library)
    await after.start('New')
    expect(after.list.map(({ id, name }) => ({ id, name }))).toEqual([{ id: profile.id, name: 'Ana' }])
    expect(studentOf(after).study.events).toEqual(events)
    expect(after.notice).toEqual({ kind: 'restored', from: expect.any(Number) as number })
    expect(studentOf(after).profile.device).not.toBe(profile.device)
  })

  test('skip a damaged copy', async () => {
    const files = new Map<string, string>(), library = createMemoryLibrary<StudyEvent>()
    const before = device(files, undefined, library)
    await before.start('Ana')
    await studySome(studentOf(before)); now += day; await studySome(studentOf(before))
    const [older, newer] = [...files.keys()] as [string, string]
    files.set(newer, files.get(newer)!.slice(0, 100))
    const { profile } = studentOf(before)
    await library.remove(profile.id); await library.save(profile)
    const after = device(files, undefined, library)
    await after.start('New')
    expect(after.notice).toEqual({ kind: 'restored', from: Number(older.split('.')[1]) })
  })

  test('without any copy, the loss is said openly', async () => {
    const library = createMemoryLibrary<StudyEvent>(), it = device(undefined, undefined, library)
    await library.save({ id: 'x-1', name: 'S', device: 'd', createdAt: 1, usedAt: 1, events: 3 })
    await it.start('S')
    expect(it.notice).toEqual({ kind: 'lost' })
    expect(it.screen.at).toBe('home')
  })

  test('replace a profile that cannot be read, only when told to', async () => {
    const files = new Map<string, string>(), library = createMemoryLibrary<StudyEvent>()
    const before = device(files, undefined, library)
    await before.start('Ana')
    await studySome(studentOf(before))
    const { profile, study } = studentOf(before)
    let broken = true
    const after = device(files, undefined, { ...library, open: async (id) => { if (broken) throw new Error('damaged'); return library.open(id) }, remove: async (id) => { broken = false; await library.remove(id) } })
    await after.start('New')
    if (after.screen.at !== 'unreadable') throw new Error(after.screen.at)
    await after.replace(after.screen.profile, after.screen.backup!)
    expect(studentOf(after).profile.id).toBe(profile.id)
    expect(studentOf(after).study.events).toEqual(study.events)
  })
})
