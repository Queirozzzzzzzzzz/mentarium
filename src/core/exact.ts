/**
 * Exponential and logarithm that give the same bits everywhere. Browsers may round `Math.exp`, `Math.log`
 * and `**` differently, and one different digit can change a plan. Basic arithmetic has no such freedom.
 */
const ln2 = 0.6931471805599453

export function exp(x: number): number {
  if (x < -700) return 0
  if (x > 700) return Infinity
  // e^x = 2^power × e^rest, with a rest small enough for a short series.
  const power = Math.round(x / ln2), rest = x - power * ln2
  let sum = 1
  for (let n = 14; n > 0; n--) sum = 1 + sum * rest / n
  for (let i = 0; i < Math.abs(power); i++) sum *= power > 0 ? 2 : 0.5
  return sum
}

/** Natural logarithm of a positive number. */
export function ln(x: number): number {
  if (!(x > 0) || x === Infinity) return x === 0 ? -Infinity : x === Infinity ? Infinity : NaN
  let power = 0
  while (x > 1.5) { x /= 2; power++ }
  while (x < 0.75) { x *= 2; power-- }
  const t = (x - 1) / (x + 1), square = t * t
  let sum = 0
  for (let n = 25; n > 0; n -= 2) sum = sum * square + 1 / n
  return 2 * t * sum + power * ln2
}
