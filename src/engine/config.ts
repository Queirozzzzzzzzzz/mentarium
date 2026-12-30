/**
 * Every number the engine uses. All are hypotheses: see docs/ADAPTIVE_ENGINE.md.
 * After any change, raise `version`, run `npm run simulate` and note the reason in docs/PROGRESS.md.
 */
export const config = {
  version: '3',

  /** Indexes follow `levels`: foundation, enem, enem_advanced, fuvest, ita. */
  difficulty: [-2, -0.8, 0.1, 0.9, 1.9],
  /** How sharply one answer separates ability. */
  discrimination: 1.7,
  /** Expected success rate, before guessing, that counts as sufficient for a level. */
  sufficientSuccess: 0.8,
  /** Chance of a right answer without knowing. For options, a multiple of 1 in n, since a good guesser rules some out. */
  guess: { choice: 1.3, numeric: 0.02, multistep: 0.01, open: 0.05, essay: 0.05 },

  /** Where ability starts, and how many answered concepts of the same area weigh as much as that guess. */
  prior: { mean: -0.6, spread: 1.4, smallestSpread: 0.6, weight: 3 },

  /** `ready` is enough to move on to what comes next, which then confirms or denies it. `readyAfterLesson` is for prerequisites that needed one. */
  mastery: { reach: 0.85, keep: 0.6, ready: 0.6, readyAfterLesson: 0.8, families: 2, unfamiliar: 1, retainedDays: 21 },

  /**
   * How much an answer counts, from 0 to 1. A repeated question counts less, and recovers over `repeatDays`: with new numbers, or with the same text.
   * After the student read the lesson by choice, a right answer counts like one after a hint for `readingDays`.
   * Below `useful`, an answer proves nothing, so the engine waits or asks something else.
   */
  evidence: { afterHint: 0.4, readingDays: 0.5, selfGraded: 0.5, newNumbers: 0.35, newNumbersAfterLesson: 0.6, sameText: 0.2, repeatDays: 21, sameFamilyToday: 0.7, toPrerequisite: 0.3, againstPrerequisite: 0.1, useful: 0.4, oddsPerAnswer: 0.6 },

  /** Chance that ability changed, and by how much. */
  change: { explanation: [0.6, 0.8], example: [0.5, 0.6], wrongAnswer: [0.3, 0.4], rightAnswer: [0.1, 0.4], forgetting: 1.2 },
  /** Lessons work better for some students and at some times. The first answer after each lesson corrects how much is expected of them. */
  lessonEffect: { rate: 0.05, least: 0.4, most: 1.25 },
  /**
   * Some students forget sooner. It shows in how often they are right again, `after` some days, about what is still being learned, compared with what was expected.
   * Each point below that slows the growth of review intervals by `strength` points. `weight` counts as answers that went as expected.
   */
  forgetting: { after: 2.5, weight: 40, strength: 9, least: 0.3 },

  /** Likelihood of a wrong answer under each cause. */
  causes: {
    start: { prerequisite: 1, misconception: 1, interpretation: 1, calculation: 1, attention: 1, strategy: 1 },
    tagged: { misconception: 6 },
    untaggedChoice: { interpretation: 1.6 },
    untaggedNumber: { calculation: 1.6, strategy: 1.3 },
    veryFast: { attention: 3 },
    /** Applied when ability was already likely sufficient. */
    unexpected: { attention: 2, calculation: 2 },
    doubtfulPrerequisite: { prerequisite: 4 },
    likely: 0.4,
  },

  reviews: { targetRecall: 0.9, share: 0.35, sharePenalty: 6, easyTime: 0.6, creditFromHarder: 0.5 },

  score: {
    retention: 2.5, information: 0.35, unlock: 0.3, nextLevels: 0.2, minimum: 0.002,
    /** Success rates that are neither trivial nor discouraging. */
    productive: [0.65, 0.85], outsideProductive: 0.5,
    continueConcept: 2.5, sameAreaAfter: 5, sameArea: 0.8, tired: 0.7, tiredAfter: 3,
  },

  /**
   * Days before the next question on a level, by how many were already right there. Later questions prove more, and teach more, than one more today.
   * `known` is for what needed no lesson. `sureAfterLesson` is the certainty expected of a lesson when planning what will still be needed.
   */
  practice: { spacing: 4, known: 2, longest: 30, sureAfterLesson: 0.6 },

  /** `explanation` and `example` are for content that does not say how long it takes. */
  time: { dailyMinutes: 60, startsAtHour: 4, smallestMinutes: 1.5, safety: 1.25, explanation: 2, example: 2, sampleAreaDays: 20, deepMinutes: 25, deepEvery: 5 },

  examRamp: { days: 120, peak: 2 },
  /** The share of an exam's value that each level adds. */
  levelValue: { enem: [0.3, 0.5, 0.2, 0, 0], fuvest: [0.15, 0.25, 0.2, 0.35, 0.05], ita: [0.1, 0.2, 0.2, 0.25, 0.25] },

  teaching: { slip: 0.7, doubtBelow: 0.8, exampleBelow: 0.6, failedBeforeSwitch: 2, failedBeforeRest: 3, longestRest: 30 },
}
export type Config = typeof config
