/** Checks that both README files have the same structure and links. */
import { readFileSync } from 'node:fs'

const files = ['README.md', 'README.pt-BR.md'] as const
const outline = (file: string) => {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8')
  const shape = text.split(/\r?\n/).filter((line) => line.trim()).map((line) => /^(#+ |- |\d+\. |\||> |```)/.exec(line)?.[0] ?? 'text')
  const links = [...text.matchAll(/\]\(([^)]+)\)/g)].map((match) => match[1]!.replace(/-(en-US|pt-BR)\.jpg$/, '.jpg')).filter((link) => !link.startsWith('README'))
  return { shape, links }
}
const [english, portuguese] = files.map(outline)
if (JSON.stringify(english) !== JSON.stringify(portuguese)) {
  console.error('README.md and README.pt-BR.md differ in structure or links. Update them together.')
  process.exit(1)
}
console.log('READMEs match.')
