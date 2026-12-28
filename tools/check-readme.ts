/** Checks that the READMEs and the user guide have the same structure and links in both languages. */
import { readFileSync } from 'node:fs'

const pairs = [['README.md', 'README.pt-BR.md'], ['docs/guide/README.md', 'docs/guide/README.pt-BR.md']] as const
const outline = (file: string) => {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  const shape = text.split(/\r?\n/).filter((line) => line.trim()).map((line) => /^(#+ |- |\d+\. |\||> |```)/.exec(line)?.[0] ?? 'text')
  const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]!.replace(/-(en-US|pt-BR)\.jpg$/, '.jpg').replace(/README(\.pt-BR)?\.md$/, 'README.md').replace(/^#(\d+).*/, '#$1'))
  return { shape, links }
}
for (const [english, portuguese] of pairs) {
  if (JSON.stringify(outline(english)) === JSON.stringify(outline(portuguese))) continue
  console.error(`${english} and ${portuguese} differ in structure or links. Update them together.`)
  process.exit(1)
}
console.log('READMEs match.')
