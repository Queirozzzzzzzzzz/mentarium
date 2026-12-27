# Adaptive engine

Pure, deterministic functions. Input: event log, content, configuration, current time, random seed. Output: the next activity and the reason for it.

All numbers here are **initial, configurable hypotheses**. They live in one versioned config file and change only with evidence from simulation or real use (see [Calibration](#calibration)).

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
- `c`: chance of guessing. About 1/5 for five options, near 0 for numeric answers.

Why this model: it expresses uncertainty, discounts lucky guesses, needs no training data from other students, and can be explained.

Evidence is weighted down when:

- Hints or worked steps were used.
- The same item or template family was seen recently.
- The student graded their own open answer.

New concepts start from a wide estimate, nudged by related concepts. A nudge alone never establishes mastery. After teaching, uncertainty widens, because ability may have changed.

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

1. The previous level of that same concept is mastered.
2. The prerequisites that level needs are met.

Overall ENEM readiness is never a condition. Availability does not mean selection: the scheduler still has to find the activity worth its time.

Example: strong maths, weak humanities. Most time goes to humanities, maths appears as spaced reviews and occasional Fuvest or ITA problems, and elementary maths is never assigned.

## Choosing the next activity

After every activity, candidates (probe, explanation, example, exercise, review, essay task, assessment) are scored:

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
- If nothing is worth the remaining time, end the session early.
- Every choice stores its score breakdown, shown on request as "Por que isto agora?".

### Session shapes

- **Mixed** (default): recall, new learning, practice, consolidation, in whatever proportion scores best.
- **Deep work**: up to the full 60 minutes on an essay or complex problem. Limited to about **1 in 5** sessions unless evidence supports more.
- **Assessment**: a section or short simulation. Full-length simulations are only started by the student.

### Active time

The clock pauses when the app is hidden or after **3 minutes** without interaction. Long reading, writing and paper-based problems use longer limits. The study day starts at 04:00 local time.

## Reviews

- FSRS schedules each mastered concept, targeting **0.9** estimated recall.
- Each review uses a different item or template variant.
- Grades come from results: wrong = Again, correct with help = Hard, correct = Good, effortless on a harder item = Easy.
- Solving a harder problem gives partial review credit to the prerequisites it is tagged as exercising.
- A failed review triggers a short follow-up. An explanation returns only if the gap is confirmed.

**Review share is a guideline of about 35%** over a rolling week, not a cap. Beyond it, reviews face a growing penalty, so valuable ones still win and new learning is not starved.

After missed days, reviews are re-ranked by value and spread out. There is no debt, no catch-up time and no penalty.

FSRS was designed for flashcards. Applying it to concepts with varied problems is an approximation, so personal parameter fitting waits for a substantial review history.

## Diagnosing errors

Possible causes: missing prerequisite, misconception, interpretation, calculation, attention, strategy.

1. Wrong options and common wrong answers carry misconception tags.
2. The engine keeps a probability for each cause.
3. If two causes would need different help, one short probe separates them.
4. If still unclear, it records "causa incerta" and uses a general explanation.
5. After two failed interventions, it switches teaching strategy.

## Calibration

- Simulated students with known true ability measure false mastery, missed mastery and wasted time (see [TESTING](TESTING.md)).
- The 0.85 threshold is swept from 0.75 to 0.95, and the trade-off is recorded before any change.
- In real use, delayed review results show whether "mastered" held up.
- Config changes are versioned, noted in PROGRESS, and applied by replaying the log.

## Limitations

- With one student, item difficulty begins as an author's estimate.
- Simulated students test the logic, not whether the teaching works.
- No numeric exam score is predicted until a method is validated. The app shows readiness indicators.
