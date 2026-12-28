/** Checks the content and adds it to the build: one pack per area, as content/<area>.json, and content/index.json. A build with invalid content fails. */
import { join } from 'node:path'
import type { Plugin } from 'vite'
import { buildIndex, buildPacks, checkContent } from './check.ts'
import { loadContent } from './load.ts'

const root = join(import.meta.dirname, '../../content')

function packs(): Map<string, string> {
  const checked = checkContent(loadContent(root))
  if (checked.problems.length > 0) throw new Error(`Content is not valid:\n${checked.problems.map(({ code, where, message }) => `${code}  ${where}: ${message}`).join('\n')}`)
  const list = buildPacks(checked)
  return new Map([['content/index.json', JSON.stringify(buildIndex(list))], ...list.map((pack) => [`content/${pack.area}.json`, JSON.stringify(pack)] as const)])
}

export function contentPacks(): Plugin {
  return {
    name: 'mentarium-content',
    generateBundle() {
      for (const [fileName, source] of packs()) this.emitFile({ type: 'asset', fileName, source })
    },
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const name = /\/(content\/[a-z]+\.json)$/.exec(request.url?.split('?')[0] ?? '')?.[1]
        if (!name) { next(); return }
        try {
          const pack = packs().get(name)
          if (pack === undefined) { next(); return }
          response.setHeader('content-type', 'application/json').end(pack)
        } catch (error) { next(error) }
      })
    },
  }
}
