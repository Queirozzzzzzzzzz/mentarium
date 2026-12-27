/** Shared by the simulation tests, which are split in files so that they run at the same time. */
import { levels } from '../../../src/knowledge/content.ts'
import { syntheticCurriculum } from '../../../tools/simulation/curriculum.ts'
import { fixedSchedule, measure, simulate, type Options, type Run, type Step } from '../../../tools/simulation/run.ts'
import { students, type StudentName, type Traits } from '../../../tools/simulation/student.ts'

export const graph = syntheticCurriculum()
export const runOf = (name: StudentName, traits: Partial<Traits> = {}, options: Options = {}): Run => simulate({ ...students[name], ...traits }, graph, options)
export const levelOf = (step: Step) => levels.indexOf(step.activity.level as (typeof levels)[number])
export const areaOf = (step: Step) => graph.get(step.activity.concept)!.concept.area
export const isReview = (step: Step) => step.activity.kind === 'review'
export const isLesson = (step: Step) => !step.activity.item
export const minutesOf = (steps: Step[]) => steps.reduce((sum, { minutes }) => sum + minutes, 0)
export const between = (run: Run, from: number, to: number) => run.steps.filter(({ day }) => day >= from && day < to)
export const mean = (list: number[]) => list.reduce((sum, value) => sum + value, 0) / list.length

/** What must be true of every student, whatever the profile. */
export function common(name: StudentName, run: Run) {
  const result = measure(run, graph), usual = measure(runOf(name, {}, { choose: fixedSchedule() }), graph)
  return { longestDay: result.longest, falseAtEnd: result.falseAtEnd, heldAfter30Days: result.after30, betterThanFixed: result.perHour > usual.perHour }
}
