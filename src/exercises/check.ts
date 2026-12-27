import type { Item, NumericAnswer } from '../knowledge/content.ts'
import { evaluate, type Values } from './expression.ts'
import { toleranceOf, type Instance } from './instance.ts'

/** `misconception` names the likely cause of a wrong answer, when the answer reveals one. */
export interface Result { correct: boolean; misconception?: string | undefined }

const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance + Math.abs(b) * 1e-12

export function checkNumeric(expected: NumericAnswer, values: Values, given: number): Result {
  const tolerance = toleranceOf(expected)
  if (near(given, evaluate(expected.answer, values), tolerance)) return { correct: true }
  return { correct: false, misconception: expected.wrong.find((wrong) => near(given, evaluate(wrong.value, values), tolerance))?.misconception }
}

/** Checks a number, the id of an option, or one number per step. Open answers and essays are not checked by the app. */
export function checkAnswer(item: Item, instance: Instance, given: number | string | readonly number[]): Result {
  if (item.type === 'numeric' && typeof given === 'number') return checkNumeric(item, instance.values, given)
  if (item.type === 'choice' && typeof given === 'string') {
    const option = item.options.find(({ id }) => id === given)
    return { correct: option?.correct ?? false, misconception: option?.misconception }
  }
  if (item.type === 'multistep' && typeof given === 'object') {
    const results = item.steps.map((step, i) => checkNumeric(step, instance.values, given[i] ?? NaN))
    return results.find((result) => !result.correct) ?? { correct: true }
  }
  throw new Error(`${item.id} cannot be checked with this kind of answer`)
}
