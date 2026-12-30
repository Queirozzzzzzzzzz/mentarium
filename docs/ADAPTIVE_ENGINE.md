# Adaptive engine

Pure, deterministic functions. Input: event log, content, configuration, current time, random seed. Output: the next activity and the reason for it.

All numbers here are **initial, configurable hypotheses**. They live in [`src/engine/config.ts`](../src/engine/config.ts) and change only with evidence from simulation or real use (see [Calibration](#calibration)). The numbers below were chosen with simulated students, not real ones.

## Levels

Items and mastery share five levels: `foundation`, `enem`, `enem_advanced`, `fuvest`, `ita`.

Mastery is tracked **per concept and level**. A student can be at `ita` in functions and `foundation` in the Vargas era.

## Mastery estimate

Each concept holds a probability distribution over ability θ, on a fixed grid from −4 to 4. After an answer, it is updated by Bayes' rule with:

```
P(correct | θ) = c + (1 − c) / (1 + exp(−a(θ − b)))
```

- `b`: item difficulty, starting from its level.
- `a`: how sharply the item separates ability.
- `c`: chance of guessing. A little above 1 in the number of options, since a good guesser rules some out. Near 0 for numeric answers.

Why this model: it expresses uncertainty, discounts lucky guesses, needs no training data from other students, and can be explained.

Evidence is weighted down when:

- Hints or worked steps were used.
- The same item or template family was seen recently. The weight recovers over 21 days. While a question would prove too little, the engine asks another one or waits.
- The student graded their own open answer.

New concepts start from a wide estimate, which follows what the student has shown in the same area. This alone never establishes mastery.

After teaching, the estimate rises and becomes less certain. How much it rises is learned from each student: the first answer after every lesson corrects the **lesson effect**, within limits. Without it, the engine believed that lessons had worked for students who learn slowly.

## Mastery states

| State | Condition |
|---|---|
| Not assessed | No direct evidence |
| Needs study | Likely below the target level |
| Learning | Being taught, or evidence is still inconclusive |
| Mastered at level L | P(θ sufficient for L) ≥ **0.85**, from ≥ 2 item families, including ≥ 1 unfamiliar context |
| Needs review | Mastered, with estimated recall below target |
| Long-term retained | Mastered, plus successful recall after ≥ **21 days** |

"θ sufficient for L" means an expected success rate of at least 0.8 on level-L items, before guessing.

Mastery through direct evidence also gives partial support to its prerequisites. If a prerequisite is doubtful, a probe checks it instead of assigning a lesson.

## Progression without global gates

A level is available for a concept when:

1. The easier levels of that same concept are probably sufficient (probability of at least 0.6). Requiring full mastery first made students prove the obvious.
2. The prerequisites of the concept are mastered, or probably sufficient. One that needed a lesson has to show more certainty (0.8).

So a first check asks the hardest level that the student probably already manages, plus one. Success there also proves the easier levels. After a lesson, its own level is checked before moving up.

Overall ENEM readiness is never a condition. Availability does not mean selection: the scheduler still has to find the activity worth its time.

Example: strong maths, weak humanities. Most time goes to humanities, maths appears as spaced reviews and occasional Fuvest or ITA problems, and elementary maths is never assigned.

## Choosing the next activity

After every activity, candidates (probe, explanation, example, exercise, review) are scored:

```
score = (exam gain + retention + information + depth) / expected minutes × fit
```

| Term | Meaning |
|---|---|
| Exam gain | Expected improvement × concept relevance × area weight, summed over target exams |
| Retention | Expected loss avoided by reviewing now |
| Information | Value of reducing uncertainty that would change the plan |
| Depth | Value for understanding that unlocks other concepts or higher levels |
| Fit | Adjusts for fatigue, variety and productive difficulty |

Target exams and weights come from [CURRICULUM](CURRICULUM.md). Exam gain shifts gradually between targets as dates approach or pass. After ENEM, the engine continues toward the remaining targets.

Rules:

- **60 active minutes per day is a hard limit.** Never start an activity unlikely to fit. At the limit, save and stop.
- Each area is sampled at least every **21 days**, so weaknesses cannot hide.
- **Practice is spread over days.** After two right answers on a level, or one after a lesson, the next question about it waits 4 days, then 8, 16 and up to 30. If it would open other concepts, it waits only until tomorrow. Only help after a mistake, and the first question after it, follow at once.
- Practice that should wait is still used when the day has nothing better.
- If nothing is worth the remaining time, end the session early.
- Every choice stores one reason and its score breakdown. Each reason has a message in both languages, which Phase 4 shows on request as "Por que isto agora?".
- What is mastered is only reviewed. A lesson always follows a wrong answer.
- After three failed attempts at teaching, a concept rests until the next day, then for 2, 4, 8 days and so on, up to 30. Its time goes to other concepts.

### Teach, practise, review or skip

| What the student has shown | What the engine does |
|---|---|
| Nothing yet | Asks one question, with "I don't know yet" always within reach |
| Answers "I don't know yet" | Opens the lesson at once. It counts as a gap, never as a slip, a guess or a misconception |
| Knows it | Skips the lesson, confirms, and moves up. Afterwards only reviews |
| A wrong answer on something probably known | Asks again before teaching |
| A gap | Explains, shows an example, and asks again |
| A recognised mistake | Gives the explanation that repairs it |
| A doubtful prerequisite | Checks it, and teaches it first if needed |
| Repeated failure | Changes to an explanation not read yet, then rests the concept for some days |
| Mastered, and probably fading | Reviews with another question |

**Which text is chosen**, since configuration 3:

- A change of strategy prefers a text the student has not read, and the alternative explanation first. When everything was read, the app says so ("you have read this before") and shows the search words. It never announces another path and then shows the same text.
- Teaching prefers what was written for the level being taught. Between examples, the easiest unread one comes first, skipping levels probably known.

**Lessons opened by choice** ([time rules](ARCHITECTURE.md#what-counts-as-study-time)):

- The student may open any lesson, even one that is mastered or that the plan has not reached. This never raises mastery, and never changes what is available.
- For 12 hours after it, a right answer about that concept counts like one after a hint: remembering a text just read is weaker proof. A wrong answer counts in full.

### Session shapes

- **Mixed** (default): recall, new learning, practice, consolidation, in whatever proportion scores best.
- **Deep work**: up to the full 60 minutes on an essay or complex problem. Limited to about **1 in 5** sessions unless evidence supports more.
- **Assessment**: a section or short simulation, added with exam content in Phase 7. Full-length simulations are only started by the student.

### Active time

The clock pauses when the app is hidden or after **3 minutes** without interaction. Long reading, writing and paper-based problems use longer limits. The study day starts at 04:00 local time.

## Reviews

- FSRS schedules each mastered concept, targeting **0.9** estimated recall.
- Each review uses a different item or template variant.
- Grades come from results: wrong = Again, correct with help = Hard, correct = Good, effortless on a harder item = Easy.
- Solving a harder problem gives partial review credit to the prerequisites it is tagged as exercising.
- Some students forget sooner. The engine sees it in how often they are right, some days later, about what they are still learning, compared with what it expected. For them, the time between reviews grows more slowly.
- A failed review triggers a short follow-up. An explanation returns only if the gap is confirmed.

**Review share is a guideline of about 35%** over a rolling week, not a cap. Beyond it, reviews face a growing penalty, so valuable ones still win and new learning is not starved.

After missed days, reviews are re-ranked by value and spread out. There is no debt, no catch-up time and no penalty.

FSRS was designed for flashcards. Applying it to concepts with varied problems is an approximation, so personal parameter fitting waits for a substantial review history.

## Diagnosing errors

Possible causes: missing prerequisite, misconception, interpretation, calculation, attention, strategy.

1. Wrong options and common wrong answers carry misconception tags.
2. The engine keeps a probability for each cause.
3. If a doubtful prerequisite is a likely cause, one question checks it. If it fails, it is taught first. One that is clearly known is not checked again.
4. A recognised misconception gets the explanation written to repair it.
5. Otherwise the cause is uncertain, and a general explanation is used.
6. A mistake on something probably known is treated as a slip: another question comes before any lesson.
7. After two failed interventions, it switches teaching strategy.

Telling interpretation, calculation and attention errors apart does not change the help yet. The estimate is kept, but it rests on little evidence.

## The same plan everywhere

- The same log, content, configuration and time give the same plan, on any device.
- Browsers may round `Math.exp`, `Math.log` and powers differently. The first version of the engine gave different results in Node and Chromium because of this. The engine now uses [`src/core/exact.ts`](../src/core/exact.ts), and lint forbids the others. FSRS uses them internally, but rounds every result to 8 decimals.
- CI replays one simulated year on Android emulators and compares every choice with the computer's.

## Calibration

Simulated students with a known true ability measure the engine. See [TESTING](TESTING.md#simulated-students) for the students and how to run them.

**Threshold sweep**, on 2026-12-27 with engine configuration 2: eight students, 180 days, two random seeds, 300 invented concepts. Averages:

| Threshold | False mastery when claimed | False at the end | Known but not confirmed | Time on what was known | Knowledge per hour | Still true after 90 days |
|---|---|---|---|---|---|---|
| 0.75 | 5.4% | 2.3% | 35% | 21% | 0.43 | 93% |
| 0.80 | 3.6% | 1.8% | 36% | 23% | 0.43 | 95% |
| **0.85** | **2.7%** | **1.1%** | **39%** | **24%** | **0.43** | **97%** |
| 0.90 | 1.3% | 0.7% | 43% | 27% | 0.41 | 97% |
| 0.95 | 0.7% | 0.5% | 50% | 30% | 0.40 | 99% |

**0.85 stays the default.** A quarter fewer claims are false than with 0.80, and nearly half as many at the end, at no cost in learning. Higher values cost learning time and leave more true knowledge unconfirmed.

**Configuration 2**, also on 2026-12-27, was made to waste less time on known material. Settings were chosen on random seeds 1 to 5. Both versions were then compared on seeds 101 to 104, which had not been used:

| Average of the eight students | Configuration 1 | Configuration 2 |
|---|---|---|
| Time on what was already known | 34.9% | **25.0%** |
| False mastery at the end | 2.8% | **1.5%** |
| Still true after 90 days | 92.7% | **95.3%** |
| Knowledge per hour | 0.38 | **0.43** |
| Known but not confirmed | **34%** | 40% |

- What helped: spreading practice over days, counting on the lesson when estimating how much proof a gap will still need, and not repeating checks of prerequisites that are clearly known.
- What was tried and dropped, because it did not help on several seeds: treating unconfirmed knowledge as fading, choosing easier questions for reviews, more reviews, and opening concepts with less certainty.
- One trap: spacing without exceptions raised knowledge per hour, but the beginner ran out of open concepts and studied 26 hours instead of 175. `npm run simulate` now also prints total knowledge and hours.

**A second attempt**, on 2026-12-29, looked for less waste and found none that was real. Configuration 2 stays. Averages on seeds 1 to 5:

| | False at the end | Still true after 90 days | Time on what was known | Knowledge per hour |
|---|---|---|---|---|
| Configuration 2 | 1.2% | 96.3% | 24.5% | 0.43 |
| Learning from each student how much practice teaches, and no value for information | 1.7% | 95.0% | 22.5% | 0.42 |
| The same, with threshold 0.88 | 1.2% | 96.3% | 24.6% | 0.42 |

- The change seemed to save time, but only by accepting weaker proof. At equal reliability nothing was left. **Compare candidates at equal reliability**, or a looser standard looks like progress.
- Results on two seeds pointed the wrong way more than once. Use at least five.
- Also without benefit on two seeds: moving up a level with less certainty, ending the day instead of practising early, and checking prerequisites less often.
- Rejected without a test: opening a harder level with a lesson. It would probably beat random choice in simulation, but it breaks [the teaching rules](LEARNING_SCIENCE.md#techniques): an attempt comes before any explanation.

**Configuration 3**, also on 2026-12-29, changes which text is chosen, and adds "I don't know yet" and lessons opened by choice. It was not made to score better, only to do no harm. Averages of the eight students on seeds 301 to 308, unused before:

| | False mastery when claimed | False at the end | Time on what was known | Knowledge per hour | Longest day |
|---|---|---|---|---|---|
| Configuration 2 | 2.7% | 1.35% | 24.9% | 0.413 | 60.0 min |
| Configuration 3 | 2.65% | 1.35% | 24.6% | 0.413 | 60.0 min |

The two are equal: reliability and learning did not change. The simulator does not model a student who opens lessons by choice. Unit and property tests cover that.

- In real use, delayed review results show whether "mastered" held up.
- Config changes are versioned, noted in PROGRESS, and applied by replaying the log.

## Limitations

- With one student, item difficulty begins as an author's estimate.
- Simulated students test the logic, not whether the teaching works. Their learning and forgetting are invented, and the settings were chosen on them.
- **About a quarter of simulated time goes to levels the student already knows**, beyond the two questions needed to show it. The original target was 5%, and it is **not met**. Most of the rest comes from the proof itself: a student who has just become sufficient still misses one question in five, so certainty takes several answers. Lessons on known levels take about 6%. Even with a threshold of 0.75 it is 21%, so 5% looks out of reach without giving up reliable proof.
- For students already at ENEM level, choosing at random does as well as the engine or slightly better. The target is **not met**. Much of the reason is in the model: reading the same explanation again teaches as much every time, and random choice gets about a third of its learning from such lessons, while the engine explains only after a mistake. If each new reading taught a third of the one before, the two would be about equal, with the engine slightly ahead. Whether either is true of people is unknown.
- **Most real concepts have only one way to explain.** Before configuration 3, a student who always fails was told of a different path and shown the same text 57 times out of 58. Now the app says honestly that the text was read before, but only the complete lessons have another one to offer. The invented concepts of the simulator all have one, so simulations never showed this.
- No numeric exam score is predicted until a method is validated. The app shows readiness indicators.
