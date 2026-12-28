import { beforeEach, expect, test } from 'vitest'
import { ActiveClock, patienceFor } from '../../../src/study/clock.ts'

let now = 0
const second = 1000, minute = 60_000
beforeEach(() => { now = 0 })
const clock = () => new ActiveClock(() => now, 3 * minute)

test('time counts while the student is there', () => { const it = clock(); now = 90 * second; expect(it.ms).toBe(90 * second) })
test('time in the background does not count', () => {
  const it = clock()
  now = minute; it.hide(); now = 50 * minute; it.show(); now += minute
  expect(it.ms).toBe(2 * minute)
})
test('time without any interaction stops counting', () => {
  const it = clock()
  now = 40 * minute
  expect(it.ms).toBe(3 * minute)
  it.touch(); now += minute
  expect(it.ms).toBe(4 * minute)
})
test('long reading is not mistaken for absence', () => {
  const it = clock()
  it.restart(patienceFor(8)); now = 10 * minute
  expect(it.ms).toBe(10 * minute)
})
test('taking the time starts again from zero', () => {
  const it = clock()
  now = minute
  expect(it.take()).toBe(minute)
  expect(it.ms).toBe(0)
  now += second
  expect(it.take()).toBe(second)
})
test('time spent before a reload can be added', () => { const it = clock(); it.restart(3 * minute, 5 * second); now = second; expect(it.ms).toBe(6 * second) })
test('a clock that jumps back does not subtract time', () => { const it = clock(); now = minute; expect(it.ms).toBe(minute); now = -minute; expect(it.ms).toBe(minute) })
