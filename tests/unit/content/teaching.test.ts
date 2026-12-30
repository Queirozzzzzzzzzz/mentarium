/** What a student who keeps failing is given, with the real content. */
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { defaultTargets } from '../../../src/exams/targets.ts'
import { levels } from '../../../src/knowledge/content.ts'
import { buildIndex, buildPacks, checkContent } from '../../../tools/content/check.ts'
import { loadContent } from '../../../tools/content/load.ts'
import { Session } from '../engine/fixture.ts'

const index = buildIndex(buildPacks(checkContent(loadContent(join(import.meta.dirname, '../../../content')))))

test.each(index.concepts.map((concept) => [concept.id, concept] as const))('%s never calls a text already read another path', (id, concept) => {
  // Prerequisites are left out, so that every failure is about this concept.
  for (const unknown of [false, true]) {
    const session = new Session([{ ...concept, prerequisites: [] }], { enem: { ...defaultTargets.enem!, areas: { [concept.area]: 1 } } }), read = new Set<string>()
    let lessons = 0
    for (let i = 0; i < 60; i++) {
      const plan = session.plan()
      if ('end' in plan) { session.later(1); continue }
      const { part, why, level } = session.do(false, { unknown })
      if (!part) continue
      lessons++
      if (why === 'new-strategy') expect(read, `${part} at ${level}`).not.toContain(part)
      if (why === 'read-again') expect(concept.explanations.every(({ id: other, level: from }) => read.has(other) || levels.indexOf(from ?? 'foundation') > levels.indexOf(level as 'enem'))).toBe(true)
      read.add(part)
    }
    expect(lessons, id).toBeGreaterThan(3)
  }
})
