/**
 * What every kind of storage must do. Written without a test framework, so that the same checks run in Node (memory),
 * in Chromium and inside the Android app (IndexedDB). Returns what went wrong.
 */
import { readProfileFile, writeProfileFile } from '../../src/persistence/backup.ts'
import type { ProfileLibrary } from '../../src/persistence/store.ts'

interface Fact { id: string; text: string }
const isFact = (value: unknown): value is Fact => typeof (value as Fact | null)?.id === 'string' && typeof (value as Fact).text === 'string'

export async function checkStorage(library: ProfileLibrary<Fact>, reopen: () => Promise<ProfileLibrary<Fact>>): Promise<string[]> {
  const problems: string[] = []
  const same = (what: string, found: unknown, expected: unknown) => { if (JSON.stringify(found) !== JSON.stringify(expected)) problems.push(`${what}: ${JSON.stringify(found)?.slice(0, 200)} instead of ${JSON.stringify(expected)?.slice(0, 200)}`) }
  const ids = [crypto.randomUUID(), crypto.randomUUID()] as const, fact = (n: number): Fact => ({ id: `d.${n}`, text: `fact ${n} çã` })
  const profile = (i: 0 | 1) => ({ id: ids[i], name: `Student ${i}`, device: `d${i}`, createdAt: i, usedAt: i, events: 0 })
  const sorted = (list: Fact[]) => [...list].sort((a, b) => Number(a.id.slice(2)) - Number(b.id.slice(2)))

  const others = (await library.list()).length
  await library.save(profile(0)); await library.save(profile(1)); await library.save({ ...profile(0), name: 'Renamed' })
  same('profiles are listed once', (await library.list()).length, others + 2)
  same('a profile can change', (await library.list()).find(({ id }) => id === ids[0])?.name, 'Renamed')

  const [a, b] = [await library.open(ids[0]), await library.open(ids[1])]
  await a.merge({ events: [fact(1), fact(2)], settings: { style: { value: 'aero', at: 5 } }, drafts: { answer: { value: { text: '1,5' }, at: 5 } } })
  same('another profile sees nothing', await b.readAll(), { events: [], settings: {}, drafts: {} })
  await b.merge({ events: [{ id: 'd.1', text: 'other' }], settings: { style: { value: 'modern', at: 9 } } })
  same('the first profile did not change', sorted((await a.readAll()).events), [fact(1), fact(2)])
  await a.merge({ events: [{ id: 'd.1', text: 'changed' }, fact(3)] })
  same('known events are never replaced', sorted((await a.readAll()).events), [fact(1), fact(2), fact(3)])
  await a.merge({ settings: { style: { value: 'older', at: 4 } } })
  same('an older setting does not win', (await a.readAll()).settings, { style: { value: 'aero', at: 5 } })
  await a.merge({ settings: { style: { value: 'newer', at: 6 } } })
  same('a newer setting wins', (await a.readAll()).settings['style']?.value, 'newer')

  let failed = false
  try { await a.merge({ events: [fact(4)], settings: { broken: { value: () => 0, at: 1 } } }) } catch { failed = true }
  same('what cannot be stored is reported', failed, true)
  same('a failed change leaves nothing behind', (await a.readAll()).events.length, 3)

  same('there is no snapshot at first', await a.readSnapshot(), undefined)
  await a.writeSnapshot({ count: 3 })
  same('a snapshot is kept', await a.readSnapshot(), { count: 3 })

  const many = Array.from({ length: 5000 }, (_, i) => fact(i + 10))
  await b.merge({ events: many }); await b.merge({ events: many })
  same('many events are stored once', (await b.readAll()).events.length, 5001)

  const file = readProfileFile('test', writeProfileFile('test', profile(0), await a.readAll(), 7), isFact)
  if ('problem' in file) problems.push(`the export cannot be read: ${file.problem}`)
  else {
    const copy = await library.open(crypto.randomUUID())
    await copy.merge(file); await copy.merge(file)
    const [from, to] = [await a.readAll(), await copy.readAll()]
    same('an import is complete, and importing twice changes nothing', { ...to, events: sorted(to.events) }, { ...from, events: sorted(from.events) })
  }

  a.close(); b.close()
  const again = await reopen(), kept = await again.open(ids[0])
  same('events are there after opening again', sorted((await kept.readAll()).events), [fact(1), fact(2), fact(3)])
  kept.close()
  await again.remove(ids[0])
  same('a removed profile is not listed', (await again.list()).some(({ id }) => id === ids[0]), false)
  same('a removed profile has no data', (await (await again.open(ids[0])).readAll()).events, [])
  same('the other profile is still there', (await (await again.open(ids[1])).readAll()).events.length, 5001)
  return problems
}
