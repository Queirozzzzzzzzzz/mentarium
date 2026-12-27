import { describe, expect, test } from 'vitest'
import { seedFor, shuffle, createRandom } from '../../../src/core/random.ts'
import { checkAnswer } from '../../../src/exercises/check.ts'
import { evaluate, namesIn, parseExpression } from '../../../src/exercises/expression.ts'
import { instantiate } from '../../../src/exercises/instance.ts'
import { readText, showNumber } from '../../../src/ui/contentText.ts'
import { structureSchema } from '../../../tools/content/schema.ts'
import { base, choice, numeric } from './fixture.ts'

const itemOf = (item: object) => structureSchema.parse({ ...base(), items: [item] }).items[0]!

describe('expressions', () => {
  test.each([
    ['1 + 2 * 3', 7], ['(1 + 2) * 3', 9], ['2^3^2', 512], ['-2^2', -4], ['10 - 4 - 3', 3], ['12 / 4 / 3', 1],
    ['comb(5, 2)', 10], ['fact(5)', 120], ['gcd(12, 18)', 6], ['mod(-1, 7)', 6], ['round(2.345, 2)', 2.35], ['sqrt(16) + abs(-3)', 7],
    ['min(2, 3) + max(2, 3)', 5], ['3 >= 3', 1], ['3 != 3', 0], ['1 < 0', 0], ['log2(8)', 3],
  ])('%s = %d', (source, expected) => { expect(evaluate(source, {})).toBeCloseTo(expected, 10) })
  test('uses named values', () => {
    expect(evaluate('a * x + b', { a: 2, x: 5, b: 1 })).toBe(11)
    expect([...namesIn(parseExpression('a * x + sqrt(b)'))].sort()).toEqual(['a', 'b', 'x'])
  })
  test.each(['1 +', '(1', 'foo(2)', '1 2', 'a.b', 'constructor(1)', ''])('refuses %j', (source) => { expect(() => evaluate(source, { a: 1 })).toThrow() })
})

describe('instances', () => {
  const item = itemOf(numeric('a', { params: { x: { from: 1, to: 9, step: 1 }, y: { in: [2, 4] } }, where: ['x > y'], let: { z: 'x - y' }, answer: 'z', bounds: [1, 8] }))
  test('repeat with the same seed and obey the conditions', () => {
    for (let seed = 0; seed < 200; seed++) {
      const { values } = instantiate(item, seed)
      expect(instantiate(item, seed).values).toEqual(values)
      expect(values.x!).toBeGreaterThan(values.y!)
      expect(values.z).toBe(values.x! - values.y!)
    }
  })
  test('the same seed does not put the correct option in the same place in every question', () => {
    const places = new Set(Array.from({ length: 30 }, (_, i) => instantiate(itemOf(choice(`q${i}`)), 1).optionOrder.indexOf('a')))
    expect(places.size).toBeGreaterThan(1)
    expect(seedFor('a', 1)).not.toBe(seedFor('b', 1))
  })
  test('every option appears about equally often in every place', () => {
    const counts = [0, 0, 0, 0]
    for (let seed = 0; seed < 4000; seed++) counts[shuffle(['a', 'b', 'c', 'd'], createRandom(seedFor('q', seed))).indexOf('a')]!++
    for (const count of counts) expect(Math.abs(count - 1000)).toBeLessThan(150)
  })
})

describe('checking answers', () => {
  const fixed = { params: { x: { in: [10] } }, bounds: [0, 100], decimals: 1 }
  test('accepts the exact value and names the misconception behind a known mistake', () => {
    const item = itemOf(numeric('a', { ...fixed, answer: 'x / 4', wrong: [{ value: '4 * x', misconception: 'm' }] })), instance = instantiate(item, 1)
    expect(checkAnswer(item, instance, 2.5)).toEqual({ correct: true })
    expect(checkAnswer(item, instance, 2.4).correct).toBe(false)
    expect(checkAnswer(item, instance, 40)).toEqual({ correct: false, misconception: 'm' })
  })
  test('accepts a correct rounding only where rounding is allowed', () => {
    const item = itemOf(numeric('a', { ...fixed, answer: 'x / 3', rounded: true })), instance = instantiate(item, 1)
    for (const given of [3.3, 3.33, 10 / 3]) expect(checkAnswer(item, instance, given).correct).toBe(true)
    for (const given of [3.4, 3.2, 3]) expect(checkAnswer(item, instance, given).correct).toBe(false)
  })
  test('checks options and the first wrong step', () => {
    const single = itemOf(choice('a'))
    expect(checkAnswer(single, instantiate(single, 1), 'a').correct).toBe(true)
    expect(checkAnswer(single, instantiate(single, 1), 'b')).toEqual({ correct: false, misconception: 'm' })
    const steps = itemOf({ id: 'a', family: 'f', objective: 'o', level: 'enem', context: 'familiar', minutes: 2, type: 'multistep', params: { x: { in: [3] } }, steps: [{ id: 'one', answer: 'x', bounds: [0, 9] }, { id: 'two', answer: '2 * x', bounds: [0, 9], wrong: [{ value: 'x^2', misconception: 'm' }] }] })
    expect(checkAnswer(steps, instantiate(steps, 1), [3, 6]).correct).toBe(true)
    expect(checkAnswer(steps, instantiate(steps, 1), [3, 9])).toEqual({ correct: false, misconception: 'm' })
    expect(() => checkAnswer(single, instantiate(single, 1), 3)).toThrow()
  })
})

describe('content text', () => {
  const shown = { v: { format: 'number', unit: 'km_h' }, p: { format: 'brl' } } as const, values = { v: 1234.5, p: 1250 }
  const plain = (text: string, locale: 'pt-BR' | 'en-US') => readText(text, values, shown, locale).map(({ value }) => value).join('').replace(/\s/g, ' ')
  test('writes numbers, money and units as each language expects', () => {
    expect(plain('[[v]], [[1.50]], [[p]]', 'pt-BR')).toBe('1.234,5 km/h, 1,50, R$ 1.250,00')
    expect(plain('[[v]], [[1.50]]', 'en-US')).toBe('1,234.5 km/h, 1.50')
    expect(plain('[[p]]', 'en-US')).toContain('1,250.00')
    expect(showNumber(-3, { format: 'number' }, 'pt-BR')).toBe('\u22123')
  })
  test('separates formulas, strong text and emphasis', () => {
    expect(readText('Use **isto** e *aquilo*: \\(a \\cdot [[1.5]]\\)', {}, {}, 'pt-BR')).toEqual([
      { type: 'text', value: 'Use ' }, { type: 'strong', value: 'isto' }, { type: 'text', value: ' e ' }, { type: 'emphasis', value: 'aquilo' },
      { type: 'text', value: ': ' }, { type: 'math', value: 'a \\cdot 1{,}5' },
    ])
  })
})
