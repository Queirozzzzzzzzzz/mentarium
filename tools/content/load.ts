import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { basename, join, relative } from 'node:path'
import { parse } from 'yaml'

/** Content files as read from disk, before any validation. */
export interface RawContent {
  concepts: { file: string; structure: unknown; texts: { 'pt-BR'?: unknown; 'en-US'?: unknown } }[]
  sources: unknown
  official: { file: string; data: unknown }[]
  reviews: Record<string, unknown>
}

const yamlFiles = (dir: string) => existsSync(dir) ? readdirSync(dir, { recursive: true, encoding: 'utf8' }).filter((file) => file.endsWith('.yaml')).sort().map((file) => join(dir, file)) : []
const read = (file: string): unknown => parse(readFileSync(file, 'utf8'))

export function loadContent(dir: string): RawContent {
  const files = yamlFiles(join(dir, 'concepts'))
  const isText = (file: string) => /\.(pt-BR|en-US)\.yaml$/.test(file)
  return {
    concepts: files.filter((file) => !isText(file)).map((file) => {
      const text = (locale: string) => { const path = file.replace(/yaml$/, `${locale}.yaml`); return existsSync(path) ? read(path) : undefined }
      return { file: relative(dir, file).replaceAll('\\', '/'), structure: read(file), texts: { 'pt-BR': text('pt-BR'), 'en-US': text('en-US') } }
    }),
    sources: read(join(dir, 'sources.yaml')),
    official: yamlFiles(join(dir, 'official')).map((file) => ({ file: relative(dir, file).replaceAll('\\', '/'), data: read(file) })),
    reviews: Object.fromEntries(yamlFiles(join(dir, 'checks')).map((file) => [basename(file, '.yaml'), read(file)])),
  }
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted)
  if (typeof value !== 'object' || value === null) return value
  return Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)).map(([key, inner]) => [key, sorted(inner)]))
}
/** What a translation has to match: everything but the search words, which each language chooses for itself. */
export const translated = (text: unknown): unknown => (typeof text === 'object' && text !== null ? Object.fromEntries(Object.entries(text).filter(([key]) => key !== 'search')) : text)
/** Changes when the meaning changes, not when comments or spacing do. */
export const fingerprint = (value: unknown): string => createHash('sha256').update(JSON.stringify(sorted(value))).digest('hex').slice(0, 12)
