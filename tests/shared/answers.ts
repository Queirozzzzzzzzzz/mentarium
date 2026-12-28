/** Works out what to enter for a question, from the content and the seed shown on the screen. Used by every test that studies. */
import { evaluate } from '../../src/exercises/expression.ts'
import { instantiate } from '../../src/exercises/instance.ts'
import { formatNumber, type Locale } from '../../src/i18n/index.ts'
import type { Item, NumericAnswer } from '../../src/knowledge/content.ts'

export type Entry = { typed: string[] } | { option: string } | { points: number }

export function entryFor(item: Item, seed: number, locale: Locale, right = true): Entry {
  const { values } = instantiate(item, seed)
  const typed = ({ answer, decimals, rounded }: NumericAnswer) => {
    const value = evaluate(answer, values) + (right ? 0 : 1234)
    return formatNumber(rounded ? evaluate('round(x, d)', { x: value, d: decimals }) : value, locale, { maximumFractionDigits: 12 })
  }
  if (item.type === 'numeric') return { typed: [typed(item)] }
  if (item.type === 'multistep') return { typed: item.steps.map(typed) }
  if (item.type === 'choice') return { option: item.options.find(({ correct }) => correct === right)!.id }
  return { points: item.rubric.length }
}
