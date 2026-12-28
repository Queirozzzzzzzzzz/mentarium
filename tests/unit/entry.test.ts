import { expect, test } from 'vitest'
import { readEntry } from '../../src/ui/entry.ts'

test.each([
  ['162', 162], ['162,00', 162], ['1.500,5', 1500.5], ['-3', -3], ['−3', -3], ['1/2', 0.5], ['-1/2', -0.5], ['3^2', 9], ['2^-3', 0.125], ['3²', 9], ['√9', 3], ['2√9', 6], ['√(9+16)', 5], ['-√4', -2],
  ['(1+√9)/2', 2], ['1,5/3', 0.5], ['2×3', 6], ['0,1', 0.1], [' 1 / 4 ', 0.25], ['5·10^3', 5000], ['√2,25', 1.5],
])('%s is %d in Portuguese', (text, value) => { expect(readEntry(text, 'pt-BR')).toBeCloseTo(value, 12) })
test.each([['1,500', 1500], ['1.5', 1.5], ['1,500/2', 750], ['√2.25', 1.5]])('%s is %d in English', (text, value) => { expect(readEntry(text, 'en-US')).toBeCloseTo(value, 12) })
test.each(['', ' ', '-', '1/', '√', '√-', '1/0', '√(-4)', '1.5', '1.5/2', '2^', '(1', '1)', 'x', 'sqrt(4)', 'max(1,2)', '1e5', '1<2', '1==1', '9999999999999999/3', '1 1/2', '5,'])('%j is not a number in Portuguese', (text) => { expect(readEntry(text, 'pt-BR')).toBeNull() })
