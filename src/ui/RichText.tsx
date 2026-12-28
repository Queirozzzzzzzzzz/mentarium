import { createContext, use } from 'react'
import type { Shown } from '../knowledge/content.ts'
import { readText } from './contentText.ts'
import { useLanguage } from './language.tsx'
import type { Formula } from './lessons.ts'

export const FormulaContext = createContext<Formula>((latex) => latex)

interface Props { text: string; values?: Readonly<Record<string, number>>; shown?: Readonly<Record<string, Shown>> }

/** One line of content, with its formulas and numbers. */
export function RichLine({ text, values = {}, shown = {} }: Props) {
  const { locale } = useLanguage(), formula = use(FormulaContext)
  return readText(text, values, shown, locale).map(({ type, value }, i) => {
    if (type === 'math' || type === 'display') return <span key={i} className={type} dangerouslySetInnerHTML={{ __html: formula(value, type === 'display') }} />
    if (type === 'strong') return <strong key={i}>{value}</strong>
    return type === 'emphasis' ? <em key={i}>{value}</em> : value
  })
}

/** Each line is a paragraph. */
export function RichText({ text, ...rest }: Props) {
  return text.split('\n').filter((line) => line.trim() !== '').map((line, i) => <p key={i}><RichLine text={line} {...rest} /></p>)
}
