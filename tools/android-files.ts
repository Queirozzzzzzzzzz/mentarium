/**
 * Prepares what tools/android-check.ts runs inside the Android app. It is never part of the app.
 * Usage: node tools/android-files.ts <folder>
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { writeProfileFile } from '../src/persistence/backup.ts'
import { sessionAt } from '../tests/shared/sessions.ts'
import { benchmark } from './simulation/benchmark.ts'

/** One script that runs in a page without modules. `result` is the expression it returns, where `checks` is what the entry file exports. */
export async function bundle(entry: string, result: string): Promise<string> {
  const built = await build({ configFile: false, logLevel: 'warn', publicDir: false, build: { write: false, target: 'chrome111', lib: { entry: join(import.meta.dirname, entry), formats: ['iife'], name: 'checks' } } })
  const output = [built].flat().flatMap((part) => 'output' in part ? part.output : [])[0]!
  if (output.type !== 'chunk') throw new Error(`${entry} could not be bundled`)
  return `(() => { ${output.code}; return ${result} })()`
}
/** The shared storage checks, on real databases. */
export const storageScript = () => bundle('../tests/shared/storage-in-browser.ts', 'checks.run()')

if (import.meta.main) {
  const folder = process.argv[2]
  if (!folder) throw new Error('Usage: node tools/android-files.ts <folder>')
  const { fingerprint, ...timing } = benchmark()
  console.log(timing)
  mkdirSync(folder, { recursive: true })
  // `fingerprint` is the year as this computer played it, to compare with the device.
  writeFileSync(`${folder}/benchmark.js`, await bundle('simulation/benchmark.ts', `({ ...checks.benchmark(), expected: ${fingerprint} })`))
  writeFileSync(`${folder}/storage.js`, await storageScript())
  // A copy as the web app writes it, with a question answered days ago.
  const at = Date.now() - 3 * 86_400_000, events = sessionAt({ concept: 'mat.razao', item: 'receita' }, { at, device: 'web' })
  writeFileSync(`${folder}/web-copy.json`, writeProfileFile('mentarium', { id: '5f0c1e9a-0000-4000-8000-000000000001', name: 'Web student', device: 'web', createdAt: at, usedAt: at, events: events.length }, { events: [...events, { id: 'web.4', at, schema: 1, type: 'answer_submitted', given: 1, correct: false, activeMs: 60_000 }, { id: 'web.5', at, schema: 1, type: 'session_completed', activeMs: 0 }], settings: { preferences: { value: { locale: 'en-US', style: 'aero', theme: 'light', animations: true }, at } }, drafts: {} }, at))
}
