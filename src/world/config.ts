/** Every number of the world. Changing them changes what new study earns, never what is studied. */
export const world = {
  /** Learning cost is in minutes. `levelFactor` follows `levels`: foundation, enem, enem_advanced, fuvest, ita. `retained` is a share of the mastery XP. */
  xp: { perMinute: 2, levelFactor: [0.5, 1, 1.25, 1.5, 2], unfamiliar: 5, retained: 0.5 },
  /** Total XP at which each level starts. */
  levels: [0, 50, 200, 500, 1200, 2500, 5000, 10_000, 20_000, 40_000],
  /**
   * How many levels of concepts must be mastered to reach the second stage and those after it: in the whole world, and in the region of one area.
   * Absolute numbers, because a share would fall whenever content is added.
   */
  stages: [2, 12, 40, 150, 450],
  regionStages: [1, 4, 12, 35, 80],
  /** Achievements for how many concepts were mastered at ENEM level, and for how many were remembered `rememberedDays` after the last question about them. */
  mastered: [5, 10, 25, 50, 100, 200, 400],
  remembered: [1, 5, 20, 50, 100],
  rememberedDays: 60,
}
