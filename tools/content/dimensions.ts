/** Checks that the units of a formula agree, as in (kg·m/s²)·m = J. */
import { parseExpression, type Node } from '../../src/exercises/expression.ts'
import type { Dimensions } from '../../src/knowledge/units.ts'

type Known = Readonly<Record<string, Dimensions>>
const keys = (a: Dimensions, b: Dimensions) => [...new Set([...Object.keys(a), ...Object.keys(b)])] as (keyof Dimensions)[]
const combine = (a: Dimensions, b: Dimensions, sign: 1 | -1) => scale(Object.fromEntries(keys(a, b).map((key) => [key, (a[key] ?? 0) + sign * (b[key] ?? 0)])), 1)
const scale = (a: Dimensions, by: number): Dimensions => Object.fromEntries(Object.entries(a).map(([key, power]) => [key, power * by]).filter(([, power]) => power !== 0))
export const sameDimensions = (a: Dimensions, b: Dimensions) => keys(a, b).every((key) => (a[key] ?? 0) === (b[key] ?? 0))
export const describe = (a: Dimensions) => Object.entries(a).map(([key, power]) => `${key}^${power}`).join('·') || 'no unit'

export function dimensionsOf(source: string, known: Known): Dimensions {
  const visit = (node: Node): Dimensions => {
    switch (node.type) {
      case 'number': return {}
      case 'name': return known[node.name] ?? {}
      case 'unary': return visit(node.value)
      case 'call': {
        const [first = {}, second = {}] = node.args.map(visit)
        if (node.name === 'sqrt') return scale(first, 0.5)
        if (['min', 'max', 'mod', 'gcd'].includes(node.name)) return same(first, second, source)
        if (['abs', 'floor', 'ceil', 'round'].includes(node.name)) return first
        return same(first, same(second, {}, source), source)
      }
      case 'binary': {
        const left = visit(node.left), right = visit(node.right)
        if (node.operator === '*') return combine(left, right, 1)
        if (node.operator === '/') return combine(left, right, -1)
        if (node.operator === '^') {
          same(right, {}, source)
          if (sameDimensions(left, {})) return {}
          if (node.right.type !== 'number') throw new Error(`"${source}" raises a quantity with a unit to a variable power`)
          return scale(left, node.right.value)
        }
        const both = same(left, right, source)
        return node.operator === '+' || node.operator === '-' ? both : {}
      }
    }
  }
  return visit(parseExpression(source))
}

function same(a: Dimensions, b: Dimensions, source: string): Dimensions {
  if (!sameDimensions(a, b)) throw new Error(`"${source}" combines ${describe(a)} with ${describe(b)}`)
  return a
}
