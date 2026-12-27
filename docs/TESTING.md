# Testing

## Layers

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Mastery updates, scoring, answer checking, migrations |
| Property | fast-check | Rules that must hold for any history |
| Simulation | Vitest | Long-term behaviour of the engine with simulated students |
| Content | `tools/` validators | Every concept file |
| End-to-end | Playwright | Real sessions, reload recovery, offline, responsive layouts |
| Android | Emulators in CI, plus a real phone | Native build, offline start, lifecycle, backup, performance |
| Accessibility | axe and manual checks | Every screen, light and dark |

Fast layers run on every push. Independent suites run in parallel.

## Android

- The browser tests remain the main suite, since the interface is the same. Android tests cover only what differs: starting offline, back button, keyboard, being closed by the system, backup files and upgrades.
- Emulators: Android 10 and the newest version. A tablet size is added in Phase 9.
- `ProfileStore` runs one shared set of tests on every implementation, including inside the Android WebView.
- Emulators cannot judge speed, memory or touch comfort. Those need a real mid-range phone, at least at the end of Phases 4, 6 and 9.
- Each release is installed over the previous one, with real-sized data, before it is published.

## Properties that always hold

- A day never exceeds 60 active minutes.
- The same log, content, config and seed give the same result.
- Replaying the log equals the live state.
- Export followed by import changes nothing, and merging the same events twice equals merging once.
- Changing language at any point leaves the plan, progress and XP identical.
- Actions in one profile never change another.
- A failed migration leaves the original data intact.
- XP never decreases, and repeated items never add any.
- A mastered concept is never given an introductory lesson without new evidence of a gap.
- An advanced level never depends on overall readiness.
- Missing days never increases later daily time.

## Simulated students

Each has a hidden true ability, learning rate and forgetting rate. The engine sees only answers.

| Student | Expected behaviour |
|---|---|
| Beginner in everything | Starts at foundations; difficulty rises gradually |
| Strong maths, weak humanities | No elementary maths; Fuvest or ITA problems appear; most new learning is outside maths |
| Masters most ENEM content | Quickly confirmed; most time goes to gaps and advanced levels |
| Strong start, poor retention | More reviews and shorter intervals; new learning continues |
| Irregular attendance | Re-prioritized plan; no backlog spike |
| Changing learning speed | Pace adapts within a few sessions, both ways |
| Lucky guesser | Not marked as mastered; gets numeric or unfamiliar items |
| Missing one prerequisite | The prerequisite is found and repaired, then the topic resumes |

Metrics: false mastery rate, missed mastery rate, minutes spent on already mastered material, true knowledge gained per hour, and recall after 30 and 90 days.

Baselines for comparison: a fixed weekly schedule, and random selection. The engine should beat both on knowledge gained per hour.

Initial targets, revised after the Phase 3 sweep: false mastery below 10%, and under 5% of time on already mastered material, excluding reviews.

Simulations validate the logic, not the teaching. Only real delayed-recall data can do that.

## Requirement coverage

| Requirement | Where |
|---|---|
| Session generation, skipping, difficulty, gaps, prerequisites, missed days, time limits | Simulation, property |
| Reviews and long-term retention | Unit, simulation |
| Persistence, recovery, migrations, profiles, updates, offline | Unit, property, end-to-end |
| Answer validation and curriculum integrity | Content validators |
| Progress accuracy, XP integrity, world persistence | Property |
| Translation completeness | Type checking, content validators |
| Language detection, number entry and switching | Unit, end-to-end in both languages |
| Responsive design and accessibility | End-to-end, axe |
| Android lifecycle, backup, packaging and performance | Android, real phone |

## Visual review

Automated tests cannot judge authenticity. Home and study screens are compared with period references using the checklist in [VISUAL_IDENTITY](VISUAL_IDENTITY.md#the-test), and approved by the owner.
