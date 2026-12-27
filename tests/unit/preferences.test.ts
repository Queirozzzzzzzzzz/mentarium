import { expect, test } from 'vitest'
import { createBrowserPreferenceStore, defaultPreferences } from '../../src/persistence/preferences.ts'

function memory(initial?: string) {
  let value = initial ?? null
  return { getItem: () => value, setItem: (_: string, next: string) => { value = next } }
}

test('what is written is read back', () => {
  const storage = memory()
  const chosen = { locale: 'pt-BR', style: 'aero', theme: 'dark', animations: false } as const
  createBrowserPreferenceStore(storage, 'k').write(chosen)
  expect(createBrowserPreferenceStore(storage, 'k').read()).toEqual(chosen)
})

test('preferences saved before visual styles existed are kept', () => {
  expect(createBrowserPreferenceStore(memory('{"locale":"en-US","theme":"dark","animations":false}'), 'k').read()).toEqual({ locale: 'en-US', style: 'modern', theme: 'dark', animations: false })
})

test.each([undefined, 'not json', 'null', '[]', '{"style":"glass","theme":"pink","animations":"yes","locale":7}'])('damaged data %j falls back to defaults', (data) => {
  expect(createBrowserPreferenceStore(memory(data), 'k').read()).toEqual(defaultPreferences)
})

test('blocked storage does not break the app', () => {
  const blocked = { getItem: () => { throw new Error('blocked') }, setItem: () => { throw new Error('blocked') } }
  const store = createBrowserPreferenceStore(blocked, 'k')
  expect(store.read()).toEqual(defaultPreferences)
  expect(() => store.write(defaultPreferences)).not.toThrow()
})
