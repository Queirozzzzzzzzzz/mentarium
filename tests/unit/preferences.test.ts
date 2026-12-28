import { expect, test } from 'vitest'
import { defaultPreferences, readPreferences } from '../../src/persistence/preferences.ts'

test('what was chosen is read back', () => {
  const chosen = { locale: 'pt-BR', style: 'aero', theme: 'dark', animations: false, world: false } as const
  expect(readPreferences(chosen)).toEqual(chosen)
})
test('preferences saved before visual styles existed are kept', () => {
  expect(readPreferences({ locale: 'en-US', theme: 'dark', animations: false })).toEqual({ locale: 'en-US', style: 'modern', theme: 'dark', animations: false, world: true })
})
test.each([undefined, 'text', null, [], { style: 'glass', theme: 'pink', animations: 'yes', locale: 7 }])('damaged data %j falls back to defaults', (data) => { expect(readPreferences(data)).toEqual(defaultPreferences) })
