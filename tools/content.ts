/**
 * Works with the files in content/.
 *   npm run content                 checks everything and reports sizes
 *   npm run content -- sheet <id>   prints a concept without answers, to be solved again: version 1 in Portuguese, version 2 in English
 *   npm run content -- stamp <id>   records that the English text matches the current Portuguese text
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'
import { instantiate } from '../src/exercises/instance.ts'
import { evaluate } from '../src/exercises/expression.ts'
import { readText, showNumber } from '../src/ui/contentText.ts'
import { buildPacks, checkContent, conceptFingerprint, shownIn } from './content/check.ts'
import { fingerprint, loadContent, translated } from './content/load.ts'

const root = join(import.meta.dirname, '../content')
const [command = 'check', ...ids] = process.argv.slice(2)
const raw = loadContent(root)

if (command === 'stamp') {
  for (const { file, texts } of raw.concepts) {
    if (!ids.some((id) => id === 'all' || file.endsWith(`/${id}.yaml`))) continue
    const path = join(root, file.replace(/yaml$/, 'en-US.yaml'))
    const line = `matches: ${JSON.stringify(fingerprint(translated(texts['pt-BR'])))}\n`
    const text = readFileSync(path, 'utf8')
    writeFileSync(path, /^matches:.*\n/m.test(text) ? text.replace(/^matches:.*\n/m, line) : line + text)
  }
} else {
  const { problems, concepts, sources } = checkContent(raw)
  if (command === 'sheet') {
    for (const concept of concepts.filter(({ id }) => ids.includes(id) || ids.includes('all'))) {
      console.log(`\n##### ${concept.id}   content: ${conceptFingerprint(concept)}`)
      for (const [id, passage] of Object.entries(concept.passages)) console.log(`[passage ${id}, ${passage.lang}] ${passage.text}`)
      for (const item of concept.items) for (const [seed, locale] of [[1, 'pt-BR'], [2, 'en-US']] as const) {
        const { values, optionOrder } = instantiate(item, seed)
        const text = concept.text[locale].items[item.id]!
        const show = (value: string) => readText(value, values, shownIn(item), locale).map((piece) => piece.value).join('').trim()
        console.log(`\n--- ${item.id} #${seed} (${item.type}${item.passage ? `, passage ${item.passage}` : ''})\n${show(text.prompt)}`)
        if (item.type === 'choice') for (const [i, id] of optionOrder.entries()) { const option = item.options.find((o) => o.id === id)!; console.log(`  ${'ABCDE'[i]}) ${option.value === undefined ? show(text.options![id]!) : showNumber(evaluate(option.value, values), option, locale)}`) }
        if (item.type === 'numeric') console.log(`  answer in: ${item.unit ?? 'number'}, decimals: ${item.decimals}`)
        if (item.type === 'multistep') for (const step of item.steps) console.log(`  (${step.id}, ${step.unit ?? 'number'}, decimals: ${step.decimals}) ${show(text.steps![step.id]!)}`)
      }
    }
  } else {
    for (const { code, where, message } of problems) console.error(`${code}  ${where}: ${message}`)
    const packs = buildPacks({ concepts, sources }).map((pack) => ({ pack, bytes: Buffer.from(JSON.stringify(pack)) }))
    console.table(Object.fromEntries(packs.map(({ pack, bytes }) => [pack.area, { concepts: pack.concepts.length, items: pack.concepts.reduce((sum, { items }) => sum + items.length, 0), 'kB': Math.round(bytes.length / 1000), 'kB compressed': Math.round(gzipSync(bytes).length / 1000) }])))
    const count = packs.reduce((sum, { pack }) => sum + pack.concepts.length, 0)
    // Each area is compressed separately, as it is delivered.
    const compressed = packs.reduce((sum, { bytes }) => sum + gzipSync(bytes).length, 0), full = packs.reduce((sum, { bytes }) => sum + bytes.length, 0)
    const planned = 600, limit = 50
    const projected = (compressed / count) * planned / 1e6
    console.log(`${count} concepts, ${concepts.reduce((sum, { items }) => sum + items.length, 0)} items. ${planned} concepts would need ${((full / count) * planned / 1e6).toFixed(1)} MB, ${projected.toFixed(1)} MB compressed. The download target is ${limit} MB.`)
    if (projected > limit * 0.6) console.warn('Warning: content is close to the download target.')
    if (problems.length) { console.error(`${problems.length} problems`); process.exitCode = 1 } else console.log('Content is valid.')
  }
}
