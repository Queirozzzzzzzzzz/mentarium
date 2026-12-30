import { icons } from '../design/index.ts'
import type { Standing } from '../engine/state.ts'

/** Each differs in shape, not only in color. */
export const standingMarks: Record<Standing, typeof icons.check> = { 'not-assessed': icons.dashed, 'needs-study': icons.empty, learning: icons.half, 'needs-review': icons.again, mastered: icons.check, retained: icons.star }
