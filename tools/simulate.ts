/**
 * Tests the engine on simulated students.
 *   npm run simulate             every student over 180 days, against two simpler ways of choosing
 *   npm run simulate -- sweep    the same, with several mastery thresholds
 *   npm run simulate -- set score.unlock=0.2 time.sampleAreaDays=15,mastery.reach=0.9    averages, with each group of changes
 * Add `--rereading 0.33` to make each new reading of the same text teach a third of the one before. Normally it teaches as much every time.
 * Add `--seeds 11,12,13` or `--students beginner,nearlyReady` to any of them. Settings are chosen on seeds 1 to 5, and confirmed on others.
 */
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'
import { isMainThread, parentPort, Worker } from 'node:worker_threads'
import { config, type Config } from '../src/engine/config.ts'
import { syntheticCurriculum } from './simulation/curriculum.ts'
import { fixedSchedule, measure, randomChoice, simulate } from './simulation/run.ts'
import { students, type StudentName } from './simulation/student.ts'

interface Job { student: StudentName; seed: number; changes?: string; choose?: 'fixed' | 'random'; rereading: number }
type Measures = ReturnType<typeof measure>

if (!isMainThread) {
  const graph = syntheticCurriculum()
  parentPort!.on('message', ({ student, seed, changes = '', choose, rereading }: Job) => {
    parentPort!.postMessage(measure(simulate({ ...students[student], rereading }, graph, { seed, config: changed(changes), ...(choose ? { choose: choose === 'fixed' ? fixedSchedule() : randomChoice(seed) } : {}) }), graph))
  })
} else await main()

/** Applies changes such as `score.unlock=0.2,mastery.reach=0.9`. */
function changed(changes: string): Config {
  const copy = structuredClone(config)
  for (const change of changes.split(',').filter(Boolean)) {
    const [path, value] = change.split('=') as [string, string], keys = path.split('.'), last = keys.pop()!
    const group = keys.reduce((object, key) => object[key] as Record<string, unknown>, copy as unknown as Record<string, unknown>)
    if (typeof group[last] !== 'number') throw new Error(`${path} is not a number in the configuration`)
    group[last] = Number(value)
  }
  return copy
}

/** Runs the jobs on a third of the processor's threads, which was faster than on more of them, and returns their results in the same order. */
async function runAll(jobs: Job[]): Promise<Measures[]> {
  const results: Measures[] = []
  let next = 0
  await Promise.all(Array.from({ length: Math.min(jobs.length, Math.max(1, Math.floor(availableParallelism() / 3))) }, () => new Promise<void>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url))
    let current = -1
    const more = () => { current = next++; if (current < jobs.length) worker.postMessage(jobs[current]); else void worker.terminate().then(() => { resolve() }) }
    worker.on('message', (result: Measures) => { results[current] = result; more() }).on('error', reject)
    more()
  })))
  return results
}

async function main() {
  const mean = (list: Measures[]) => Object.fromEntries(Object.keys(list[0]!).map((key) => [key, list.reduce((sum, m) => sum + m[key as keyof Measures], 0) / list.length])) as Measures
  const percent = (value: number) => +(100 * value).toFixed(1)
  const shown = (m: Measures) => ({ 'false %': percent(m.falseMastery), 'false at end %': percent(m.falseAtEnd), 'missed %': percent(m.missed), 'wasted %': percent(m.wasted), 'lessons wasted %': percent(m.lessonsWasted), 'checks %': percent(m.checking), 'reviews %': percent(m.reviews), 'gain/h': +m.perHour.toFixed(2), hours: Math.round(m.hours), mastered: Math.round(m.mastered), 'held 30d %': percent(m.after30), 'held 90d %': percent(m.after90), 'max min': +m.longest.toFixed(1), cut: Math.round(m.cut) })
  const { values: { seeds: list, students: chosen, rereading: repeated }, positionals: [mode, ...changes] } = parseArgs({ allowPositionals: true, options: { seeds: { type: 'string', default: '1,2,3,4,5' }, students: { type: 'string', default: Object.keys(students).join(',') }, rereading: { type: 'string', default: '1' } } })
  const rereading = Number(repeated), seeds = list.split(',').map(Number), names = chosen.split(',') as StudentName[]
  const groups = mode === 'sweep' ? [0.75, 0.8, 0.85, 0.9, 0.95].map((reach) => `mastery.reach=${reach}`) : mode === 'set' ? ['', ...changes] : []
  if (groups.length) {
    const size = names.length * seeds.length
    const results = await runAll(groups.flatMap((changes) => seeds.flatMap((seed) => names.map((student) => ({ student, seed, changes, rereading })))))
    console.table(Object.fromEntries(groups.map((changes, i) => [changes || 'current', shown(mean(results.slice(i * size, (i + 1) * size)))])))
    console.log('For each student: knowledge gained per hour, in total, hours, and time on what was known')
    console.table(Object.fromEntries(groups.map((changes, i) => [changes || 'current', Object.fromEntries(names.map((name, j) => {
      const own = mean(results.slice(i * size, (i + 1) * size).filter((_, n) => n % names.length === j))
      return [name, `${own.perHour.toFixed(2)} ${Math.round(own.perHour * own.hours)} ${Math.round(own.hours)}h ${percent(own.wasted)}%`]
    }))])))
    return
  }
  const ways = [undefined, 'fixed', 'random'] as const
  const results = await runAll(ways.flatMap((choose) => names.flatMap((student) => seeds.map((seed) => ({ student, seed, rereading, ...(choose ? { choose } : {}) })))))
  const of = (way: number, name: number) => { const from = (way * names.length + name) * seeds.length; return results.slice(from, from + seeds.length) }
  console.table(Object.fromEntries(names.map((name, i) => [name, shown(mean(of(0, i)))])))
  console.log(`Knowledge gained per hour, on average over seeds ${list}, and how many of them the engine wins against random choice`)
  console.table(Object.fromEntries(names.map((name, i) => [name, {
    ...Object.fromEntries(['engine', 'fixed schedule', 'random'].map((label, j) => [label, +mean(of(j, i)).perHour.toFixed(2)])),
    wins: of(0, i).filter(({ perHour }, n) => perHour > of(2, i)[n]!.perHour).length,
  }])))
}
