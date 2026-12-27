/**
 * Times the engine on this computer. Given a file name, it also writes the benchmark there as one script,
 * which tools/android-check.ts runs inside the app. It is never part of the app.
 * Usage: node tools/benchmark.ts [file.js]
 */
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { build } from 'vite'
import { benchmark } from './simulation/benchmark.ts'

const { fingerprint, ...timing } = benchmark()
console.log(timing)
const file = process.argv[2]
if (file) {
  const result = await build({ configFile: false, logLevel: 'warn', build: { write: false, target: 'chrome111', lib: { entry: join(import.meta.dirname, 'simulation/benchmark.ts'), formats: ['iife'], name: 'engine' } } })
  const output = [result].flat().flatMap((part) => 'output' in part ? part.output : [])[0]!
  if (output.type !== 'chunk') throw new Error('The benchmark could not be bundled')
  // `fingerprint` is the year as this computer played it, to compare with the device.
  writeFileSync(file, `(() => { ${output.code}; return { ...engine.benchmark(), expected: ${fingerprint} } })()`)
}
