# Roadmap

Each phase needs the owner's approval to begin, and ends with passing checks, a commit, a push and an updated [PROGRESS](PROGRESS.md).

Token figures are rough estimates of model output. Content estimates are recalculated from the measured cost of the Phase 2 seed.

| Phase | Result | Output tokens |
|---|---|---|
| 0 | Documentation | 25k |
| 1 | Foundation and visual identity | 90k |
| 2 | Content pipeline and seed curriculum | 360k |
| 3 | Adaptive engine and reviews | 150k |
| 4 | Guided daily session: **first usable release** | 150k |
| 5 | History and progress | 80k |
| 6 | Gamification and world | 80k |
| 7 | ENEM content, essays, simulations | ~5M |
| 8 | Fuvest and ITA completion | ~3M |
| 9 | Hardening | 70k |

Studying starts after Phase 4. Content batches then continue alongside Phases 5 and 6.

## Phase 0: Documentation

- [x] All 12 documents exist, with working internal links.
- [x] Licenses are in place.
- [x] Exam and licensing facts cite sources.
- [x] Pushed to GitHub.

## Phase 1: Foundation and visual identity

- [ ] The app installs, and opens offline after the first visit.
- [ ] CI runs type checking, lint, tests and build.
- [ ] Module dependency rules are enforced by lint.
- [ ] Home and study screens work from 360 px to desktop, by keyboard, in light, dark and reduced motion, with no axe violations.
- [ ] **The owner approves both screens before any other screen is built.**

## Phase 2: Content pipeline and seed

- [ ] Content format 1.0 with schema, compiler and all [automated checks](CONTENT_FORMAT.md#automated-checks).
- [ ] Deliberately broken fixtures fail each check.
- [ ] About 25 seed concepts across all areas, at `cross_checked`.
- [ ] Mathematics seeds reach Fuvest or ITA level where natural.
- [ ] Cost per concept is measured, and content estimates are updated.

## Phase 3: Adaptive engine and reviews

- [ ] All eight [simulated students](TESTING.md#simulated-students) meet their expectations.
- [ ] No simulated day exceeds 60 minutes over 180 days.
- [ ] The same log and seed always give the same plan.
- [ ] Advanced levels open per concept, regardless of overall readiness.
- [ ] A threshold sweep is documented, and the default is chosen from it.
- [ ] Every choice has a readable reason.

## Phase 4: Guided daily session

- [ ] Open, click, study, summary: no planning decisions required.
- [ ] Supports numeric, choice, open and multistep answers.
- [ ] A reload at any point loses at most the answer being typed.
- [ ] Two profiles on one device share no data: mastery, history, schedule, reviews, XP, settings or world.
- [ ] A profile exported on one device imports completely on another. Importing twice changes nothing.
- [ ] Storage is used only through the `ProfileStore` interface, shown by an in-memory version passing the same tests.
- [ ] Updating from the previous build preserves all progress.
- [ ] A complete session works offline.
- [ ] Publicly deployed to GitHub Pages, and installed successfully on Windows, Android and iOS.
- [ ] An illustrated user guide in Portuguese covers installing, profiles, daily use, backup and moving devices. A non-technical person can follow it unaided.

## Phase 5: History and progress

- [ ] The calendar shows completed, partial and missed days, neutrally.
- [ ] Every displayed number matches a replay of the log.
- [ ] Knowledge map shows all six mastery states.
- [ ] Measured performance, estimated mastery, estimated retention, readiness and official scores are visibly distinct.

## Phase 6: Gamification and world

- [ ] 1,000 repeated easy answers earn 0 XP.
- [ ] Session plans are identical with gamification on and off.
- [ ] The world is identical after export and import.

## Phase 7: ENEM content, essays and simulations

- [ ] Every ENEM knowledge object is mapped, and coverage is shown per area.
- [ ] Every published item is `cross_checked` or better.
- [ ] Essay training covers all five competencies, with full 60-minute essay sessions.
- [ ] Essay feedback is labelled as unofficial.
- [ ] Full-length simulations are optional and only started by the student.

Fuvest and ITA levels are added to concepts here whenever they fit naturally.

## Phase 8: Fuvest and ITA completion

- [ ] Remaining syllabus items are mapped and written.
- [ ] Blueprints match the then-current editais.

This phase fills gaps in coverage. It is **not** a gate: advanced material is available from Phase 2 onward.

## Phase 9: Hardening

- [ ] Tested on a mid-range Android phone and an ordinary laptop.
- [ ] Startup stays under 2 seconds with a simulated three-year history.
- [ ] Every past data version migrates, for every profile, with no lost events.
- [ ] Full accessibility and license audits pass.
