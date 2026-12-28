import { describe, expect, test } from 'vitest'
import { readProfileFile, writeProfileFile } from '../../../src/persistence/backup.ts'
import { createMemoryLibrary } from '../../../src/persistence/memory.ts'
import { isStudyEvent } from '../../../src/core/events.ts'
import { checkStorage } from '../../shared/storage.ts'

test('the in-memory storage does everything a storage must', async () => {
  const library = createMemoryLibrary<{ id: string; text: string }>()
  expect(await checkStorage(library, async () => library)).toEqual([])
})

describe('profile files', () => {
  const profile = { id: '7c1a2b3c-0000-4000-8000-000000000001', name: 'Ana', device: 'd-1', createdAt: 1, usedAt: 2, events: 1 }
  const event = { id: 'd-1.1', at: 5, schema: 1, type: 'answer_submitted', given: 1.5, correct: true, activeMs: 1000 } as const
  const file = (change: (raw: Record<string, unknown>) => void = () => {}) => {
    const raw = JSON.parse(writeProfileFile('mentarium', profile, { events: [event], settings: {}, drafts: {} }, 9)) as Record<string, unknown>
    change(raw)
    return readProfileFile('mentarium', JSON.stringify(raw), isStudyEvent)
  }
  test('a good file is read back', () => { expect(file()).toMatchObject({ profile: { id: profile.id, name: 'Ana' }, events: [event] }) })
  test.each([
    ['another app', 'other-app', (raw) => { raw['app'] = 'linguarium' }],
    ['a newer format', 'newer', (raw) => { raw['format'] = 2 }],
    ['newer events', 'newer', (raw) => { raw['events'] = [{ ...event, schema: 2 }] }],
    ['an unknown kind of event', 'damaged', (raw) => { raw['events'] = [{ ...event, type: 'xp_granted' }] }],
    ['an impossible time', 'damaged', (raw) => { raw['events'] = [{ ...event, activeMs: -5 }] }],
    ['an answer that is not one', 'damaged', (raw) => { raw['events'] = [{ ...event, given: { a: 1 } }] }],
    ['an id that could name another database', 'damaged', (raw) => { raw['profile'] = { ...profile, id: '../app' } }],
    ['settings without a time', 'damaged', (raw) => { raw['settings'] = { style: { value: 1 } } }],
    ['no events', 'damaged', (raw) => { delete raw['events'] }],
  ] as [string, string, (raw: Record<string, unknown>) => void][])('%s is refused', (_, problem, change) => { expect(file(change)).toEqual({ problem }) })
  test('text that is not JSON is refused', () => { expect(readProfileFile('mentarium', '{"app":', isStudyEvent)).toEqual({ problem: 'unreadable' }) })
})
