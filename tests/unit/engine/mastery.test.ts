import { describe, expect, test } from 'vitest'
import { exp, ln } from '../../../src/core/exact.ts'
import { day, studyDay } from '../../../src/core/time.ts'
import { config } from '../../../src/engine/config.ts'
import { bell, expectedSuccess, learnFrom, meanOf, shift, sureness, varianceOf } from '../../../src/engine/mastery.ts'
import { recall, remember } from '../../../src/engine/memory.ts'

const wide = bell(0, 1.4), sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
const spread = (belief: number[]) => varianceOf(belief, meanOf(belief))

describe('ability', () => {
  test('every update keeps a probability distribution', () => {
    let belief = wide
    for (let i = 0; i < 300; i++) belief = i % 7 === 0 ? shift(belief, 0.5, i % 2 ? 0.8 : -0.4) : learnFrom(belief, i % 3 > 0, i % 5, 0.2, 1, config)
    expect(sum(belief)).toBeCloseTo(1, 9)
    expect(belief.every((p) => p >= 0)).toBe(true)
  })
  test('answers move it in the right direction and make it more certain', () => {
    const right = learnFrom(wide, true, 1, 0.02, 1, config), wrong = learnFrom(wide, false, 1, 0.02, 1, config)
    expect(meanOf(right)).toBeGreaterThan(meanOf(wide))
    expect(meanOf(wrong)).toBeLessThan(meanOf(wide))
    expect(spread(right)).toBeLessThan(spread(wide))
  })
  test('a right answer that could be a guess proves less', () => {
    expect(meanOf(learnFrom(wide, true, 1, 0.3, 1, config))).toBeLessThan(meanOf(learnFrom(wide, true, 1, 0.02, 1, config)))
  })
  test('partial evidence moves it less, and none at all moves nothing', () => {
    expect(meanOf(learnFrom(wide, true, 1, 0.02, 0.4, config))).toBeLessThan(meanOf(learnFrom(wide, true, 1, 0.02, 1, config)))
    expect(meanOf(learnFrom(wide, true, 1, 0.02, 0, config))).toBeCloseTo(meanOf(wide), 9)
  })
  test('teaching raises it and makes it less certain', () => {
    const narrow = bell(-1, 0.4), taught = shift(narrow, 0.6, 0.8)
    expect(meanOf(taught)).toBeCloseTo(meanOf(narrow) + 0.48, 2)
    expect(spread(taught)).toBeGreaterThan(spread(narrow))
  })
  test('sufficient means an expected success of 0.8 before guessing', () => {
    const edge = config.difficulty[1]! + Math.log(4) / config.discrimination
    expect(expectedSuccess(bell(edge, 0.05), 1, 0, config)).toBeCloseTo(0.8, 1)
    expect(sureness(bell(edge + 0.4, 0.1), config)[1]).toBeGreaterThan(0.95)
    expect(sureness(bell(edge - 0.4, 0.1), config)[1]).toBeLessThan(0.05)
  })
  test('a harder level is never more certain than an easier one', () => {
    const sure = sureness(learnFrom(wide, true, 3, 0.2, 1, config), config)
    for (let level = 1; level < sure.length; level++) expect(sure[level]).toBeLessThanOrEqual(sure[level - 1]!)
  })
})

test('exact functions agree with the usual ones, and always give the same bits', () => {
  for (let x = -40; x <= 40; x += 0.37) expect(Math.abs(exp(x) / Math.exp(x) - 1)).toBeLessThan(1e-13)
  for (let x = 1e-6; x < 1e6; x *= 1.7) expect(Math.abs(ln(x) - Math.log(x))).toBeLessThan(1e-13)
  expect([exp(0), ln(1), exp(-1000), ln(0), exp(1)]).toEqual([1, 0, 0, -Infinity, 2.7182818284590455])
})

describe('memory', () => {
  const first = remember(undefined, 3, 0)
  test('recall fades from 1, and slower after each success', () => {
    expect(recall(first, 0)).toBe(1)
    expect(recall(first, 10 * day)).toBeLessThan(recall(first, 2 * day))
    const second = remember(first, 3, 3 * day)
    expect(recall(second, 13 * day)).toBeGreaterThan(recall(first, 10 * day))
  })
  test('forgetting brings the next review closer, and ease moves it away', () => {
    const at = 5 * day, stability = ([1, 2, 3, 4] as const).map((grade) => remember(first, grade, at).stability)
    expect(stability).toEqual([...stability].sort((a, b) => a - b))
    expect(stability[0]).toBeLessThan(first.stability)
  })
  test('a clock that went back does not break it', () => { expect(recall(first, -day)).toBe(1) })
})

test('the study day changes at 04:00 local time', () => {
  const brasilia = -180, at = (hour: number) => Date.UTC(2027, 0, 5, hour + 3)
  expect(studyDay(at(3), brasilia)).toBe(studyDay(at(3), brasilia))
  expect(studyDay(at(4), brasilia)).toBe(studyDay(at(3), brasilia) + 1)
  expect(studyDay(at(23), brasilia)).toBe(studyDay(at(4), brasilia))
})
