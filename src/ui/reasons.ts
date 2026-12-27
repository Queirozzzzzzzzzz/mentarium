import type { Plan, Reason } from '../engine/plan.ts'
import type { enUS } from './messages/en-US.ts'

/** The message that tells the student why this was chosen, or why the session ends. A reason without a message is a type error. */
export function reasonMessage(plan: { why: Reason } | Extract<Plan, { end: string }>) {
  return ('end' in plan ? `end-${plan.end}` as const : `why-${plan.why}` as const) satisfies keyof typeof enUS
}
