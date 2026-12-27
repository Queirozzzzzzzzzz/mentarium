/**
 * The small arithmetic language used by exercise templates, with its own
 * evaluator. Example: "round(p * (1 - d/100)^2, 2)". Comparisons give 1 or 0.
 */
export type Node =
  | { type: 'number'; value: number }
  | { type: 'name'; name: string }
  | { type: 'unary'; value: Node }
  | { type: 'binary'; operator: string; left: Node; right: Node }
  | { type: 'call'; name: string; args: Node[] }

const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b))
const factorial = (n: number): number => {
  if (!Number.isInteger(n) || n < 0 || n > 170) return NaN
  let product = 1
  for (let i = 2; i <= n; i++) product *= i
  return product
}
const functions: Record<string, { arity: number; run: (...args: number[]) => number }> = {
  sqrt: { arity: 1, run: Math.sqrt },
  abs: { arity: 1, run: Math.abs },
  floor: { arity: 1, run: Math.floor },
  ceil: { arity: 1, run: Math.ceil },
  log2: { arity: 1, run: Math.log2 },
  log10: { arity: 1, run: Math.log10 },
  fact: { arity: 1, run: factorial },
  round: { arity: 2, run: (x, digits) => Math.round((x + Number.EPSILON * x) * 10 ** digits) / 10 ** digits },
  min: { arity: 2, run: Math.min },
  max: { arity: 2, run: Math.max },
  mod: { arity: 2, run: (a, b) => ((a % b) + b) % b },
  gcd: { arity: 2, run: gcd },
  comb: { arity: 2, run: (n, k) => Math.round(factorial(n) / (factorial(k) * factorial(n - k))) },
}
const precedence: Record<string, number> = { '==': 1, '!=': 1, '<': 1, '<=': 1, '>': 1, '>=': 1, '+': 2, '-': 2, '*': 3, '/': 3, '^': 5 }

export function parseExpression(source: string): Node {
  const tokens = source.match(/\d+(?:\.\d+)?(?:e-?\d+)?|[A-Za-z_]\w*|[<>=!]=|[-+*/^(),<>]|\S/g) ?? []
  let at = 0
  const fail = (): never => { throw new Error(`Cannot read the expression "${source}" near "${tokens[at] ?? 'the end'}"`) }
  const expect = (token: string) => { if (tokens[at] !== token) fail(); at++ }

  const primary = (): Node => {
    const token = tokens[at++]
    if (token === undefined) { at--; return fail() }
    if (/^\d/.test(token)) return { type: 'number', value: Number(token) }
    if (token === '-') return { type: 'unary', value: binary(4) }
    if (token === '(') { const inner = binary(0); expect(')'); return inner }
    if (/^[A-Za-z_]/.test(token)) {
      if (tokens[at] !== '(') return { type: 'name', name: token }
      at++
      const args = [binary(0)]
      while (tokens[at] === ',') { at++; args.push(binary(0)) }
      expect(')')
      if (!Object.hasOwn(functions, token) || functions[token]!.arity !== args.length) throw new Error(`Unknown function ${token} with ${args.length} values in "${source}"`)
      return { type: 'call', name: token, args }
    }
    at--
    return fail()
  }
  const binary = (minimum: number): Node => {
    let left = primary()
    for (;;) {
      const operator = tokens[at]
      const strength = operator === undefined ? undefined : precedence[operator]
      if (operator === undefined || strength === undefined || strength < minimum) return left
      at++
      left = { type: 'binary', operator, left, right: binary(operator === '^' ? strength : strength + 1) }
    }
  }
  const node = binary(0)
  if (at < tokens.length) fail()
  return node
}

export function namesIn(node: Node): string[] {
  switch (node.type) {
    case 'number': return []
    case 'name': return [node.name]
    case 'unary': return namesIn(node.value)
    case 'binary': return [...namesIn(node.left), ...namesIn(node.right)]
    case 'call': return node.args.flatMap(namesIn)
  }
}

export type Values = Readonly<Record<string, number>>

function run(node: Node, values: Values): number {
  switch (node.type) {
    case 'number': return node.value
    case 'name': {
      if (!Object.hasOwn(values, node.name)) throw new Error(`Unknown name ${node.name}`)
      return values[node.name]!
    }
    case 'unary': return -run(node.value, values)
    case 'call': return functions[node.name]!.run(...node.args.map((arg) => run(arg, values)))
    case 'binary': {
      const a = run(node.left, values), b = run(node.right, values)
      switch (node.operator) {
        case '+': return a + b
        case '-': return a - b
        case '*': return a * b
        case '/': return a / b
        case '^': return a ** b
        case '==': return Number(Math.abs(a - b) < 1e-9)
        case '!=': return Number(Math.abs(a - b) >= 1e-9)
        case '<': return Number(a < b)
        case '<=': return Number(a <= b)
        case '>': return Number(a > b)
        default: return Number(a >= b)
      }
    }
  }
}

const parsed = new Map<string, Node>()
export function evaluate(source: string, values: Values): number {
  let node = parsed.get(source)
  if (!node) parsed.set(source, node = parseExpression(source))
  return run(node, values)
}
