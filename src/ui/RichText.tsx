import { createContext, use } from 'react'
import type { Concept, Shown } from '../knowledge/content.ts'
import { figureLabel, readBlocks, readText } from './contentText.ts'
import { useLanguage } from './language.tsx'
import type { Formula } from './lessons.ts'

/** What texts of a concept may refer to: its figures, and what draws formulas. */
export const LessonContext = createContext<{ formula: Formula; concept?: Concept }>({ formula: (latex) => latex })

interface Props { text: string; values?: Readonly<Record<string, number>>; shown?: Readonly<Record<string, Shown>> }

/** One line of content, with its formulas and numbers. */
export function RichLine({ text, values = {}, shown = {} }: Props) {
  const { locale } = useLanguage(), { formula } = use(LessonContext)
  const pieces = readText(text, values, shown, locale)
  /** Punctuation right after a formula stays on its line. */
  const closing = (i: number) => (pieces[i]?.type === 'math' && pieces[i + 1]?.type === 'text' ? /^[.,;:!?)]+/.exec(pieces[i + 1]!.value)?.[0] ?? '' : '')
  return pieces.map(({ type, value }, i) => {
    if (type === 'math' || type === 'display') {
      const drawn = <span key={i} className={type} dangerouslySetInnerHTML={{ __html: formula(value, type === 'display') }} />
      return closing(i) ? <span key={i} className="closed">{drawn}{closing(i)}</span> : drawn
    }
    if (type === 'strong') return <strong key={i}>{value}</strong>
    return type === 'emphasis' ? <em key={i}>{value}</em> : value.slice(closing(i - 1).length)
  })
}

export function RichText({ text, ...rest }: Props) {
  const line = (value: string) => <RichLine text={value} {...rest} />
  return readBlocks(text).map((block, i) => {
    switch (block.type) {
      case 'paragraph': return <p key={i}>{line(block.value)}</p>
      case 'figure': return <Figure key={i} name={block.value} />
      case 'list': return <ul key={i} className="text__list">{block.items.map((item, j) => <li key={j}>{line(item)}</li>)}</ul>
      case 'table': return (
        <div key={i} className="text__table" tabIndex={0}>
          <table>
            <thead><tr>{block.rows[0]!.map((cell, j) => <th key={j} scope="col">{line(cell)}</th>)}</tr></thead>
            <tbody>{block.rows.slice(1).map((row, j) => <tr key={j}>{row.map((cell, k) => <td key={k}>{line(cell)}</td>)}</tr>)}</tbody>
          </table>
        </div>
      )
    }
  })
}

/** A solution or an example: one text, or steps. */
export function RichSteps({ steps, ...rest }: Omit<Props, 'text'> & { steps: readonly string[] }) {
  return <ol className="study__solution">{steps.map((step, i) => <li key={i}><RichText text={step} {...rest} /></li>)}</ol>
}

const escaped = (text: string) => text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** The drawing was checked when the content was packaged: it can only hold shapes and labels. See tools/content/figure.ts. */
function Figure({ name }: { name: string }) {
  const { locale } = useLanguage(), { concept } = use(LessonContext)
  const drawing = concept?.figures?.[name], text = concept?.text[locale].figures?.[name]
  if (!drawing || !text) return null
  const label = (id: string) => escaped(readText(text.labels?.[id] ?? '', {}, {}, locale).map(({ value }) => value).join(''))
  return (
    <figure className="figure">
      <svg viewBox={`0 0 ${drawing.size[0]} ${drawing.size[1]}`} role="img" aria-label={text.description} dangerouslySetInnerHTML={{ __html: drawing.svg.replaceAll(new RegExp(figureLabel, 'g'), (_, id: string) => label(id)) }} />
      <figcaption><RichLine text={text.caption} /></figcaption>
    </figure>
  )
}
