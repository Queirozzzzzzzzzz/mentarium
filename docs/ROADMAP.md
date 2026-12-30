# Roadmap

Each phase needs the owner's approval to begin, and ends with passing checks, a commit, a push and an updated [PROGRESS](PROGRESS.md).

Content figures include both languages, with translation adding about 30%. Token figures are rough estimates of model output, worked out from the length of what was written. Writing the Phase 2 seed took 121k tokens for 25 concepts, about 5k each. The three [complete lessons](CONTENT_FORMAT.md#complete-lessons-format-11) of Phase 6B are three times as long (36,000 characters each, in both languages). They took about 11k each to write, and about 15k with corrections and cross-checking, where 8k had been expected. Phases 7 and 8 add more questions and levels per concept, so they assume about 20k.

| Phase | Result | Output tokens |
|---|---|---|
| 0 | Documentation | 25k |
| 1 | Foundation, visual identity and languages, Android build check | 130k |
| 2 | Content pipeline and seed curriculum | ~250k |
| 3 | Adaptive engine and reviews | 150k |
| 4 | Guided daily session: **first usable release** | 180k |
| 5 | History and progress | 80k |
| 6 | Gamification and world | 80k |
| 6B | Complete lessons | ~150k for the app and samples, ~330k for the other 22 |
| 7 | ENEM content, essays, simulations | ~8M, plus essays and simulations |
| 8 | Fuvest and ITA completion | ~4M |
| 9 | Hardening | 70k |
| 10 | Google Play distribution | 40k |

Studying starts after Phase 4. Content batches then continue alongside Phases 5 and 6.

## Phase 0: Documentation

- [x] All 12 documents exist, with working internal links.
- [x] Licenses are in place.
- [x] Exam and licensing facts cite sources.
- [x] Pushed to GitHub.

## Phase 1: Foundation, visual identity and languages

- [x] The app installs, and opens offline after the first visit.
- [x] CI runs type checking, lint, tests and build.
- [x] Module dependency rules are enforced by lint.
- [x] Home and study screens work from 360 px to desktop, by keyboard, in light, dark and reduced motion, with no axe violations.
- [x] Both screens work fully in pt-BR and en-US, with a language selector in settings.
- [x] Browser detection follows the documented order, and unsupported languages get English.
- [x] The build fails on a missing message or placeholder, and lint fails on literal interface text.
- [x] CI checks that both READMEs have matching structure and links.
- [x] The language is saved through an interface that Phase 4 connects to student profiles.
- [x] The owner approves the Frutiger Aero home and study screens.
- [x] Two visual styles, Modern (default) and Frutiger Aero, are chosen in settings and remembered. They share every screen, and work in light, dark and both languages.
- [x] The owner gives final approval of the Modern style.

**Android build check**

- [x] A Capacitor project builds a debug APK in GitHub Actions from the same source as the web app. The web build is unchanged.
- [x] The app opens in airplane mode on emulators with Android 14 and the newest Android, showing the home, study and settings screens in both styles and languages.
- [x] On an Android 10 emulator, whose factory WebView is too old, the app installs and explains how to update it.
- [ ] The app opens on Android 10 with an updated WebView. Needs a real phone.
- [x] Lint allows `@capacitor/*` only in `src/platform`.
- [x] Nothing hides behind system bars or the keyboard, and the back button works as documented.
- [x] Leaving and returning, rotation, a forced stop and an app update lose no answer or setting they should keep.
- [x] Download size, memory and startup time are recorded on emulators.
- [x] Permissions in the final manifest are listed and explained.
- [ ] **The owner completes the [checklist on a real phone](TESTING.md#checklist-for-a-real-phone).**

## Phase 2: Content pipeline and seed

- [x] Content format 1.0 with schema, compiler and all [automated checks](CONTENT_FORMAT.md#automated-checks).
- [x] Deliberately broken fixtures fail each check.
- [x] About 25 seed concepts across all areas, in both languages, at `machine_checked`.
- [x] The same concepts at `cross_checked`, by AI agents that had not seen the answers. This is [not human validation](CONTENT_FORMAT.md#validation-status).
- [x] Mathematics seeds reach Fuvest or ITA level where natural. After the review none is labelled `ita`: the three that were are closer to Fuvest.
- [x] Cost per concept is measured, and content estimates are updated.
- [x] Content is packaged by area. Its projected full size fits the [download target](ARCHITECTURE.md#performance-targets).

## Phase 3: Adaptive engine and reviews

- [x] All eight [simulated students](TESTING.md#simulated-students) meet their expectations. Two of the engine's [initial targets](TESTING.md#simulated-students) are not met, though configuration 2 comes much closer to both.
- [x] No simulated day exceeds 60 minutes over 180 days.
- [x] The same log and seed always give the same plan.
- [x] Advanced levels open per concept, regardless of overall readiness.
- [x] A [threshold sweep](ADAPTIVE_ENGINE.md#calibration) is documented, and the default is chosen from it.
- [x] Every choice has a readable reason, in both languages.
- [x] Choosing the next activity meets its [time target](ARCHITECTURE.md#performance-targets) with a one-year log, on Android emulators. Not measured on a phone.

## Phase 4: Guided daily session

- [x] Open, click, study, summary: no planning decisions required.
- [x] Supports numeric, choice, open and multistep answers.
- [x] A reload at any point loses at most the answer being typed.
- [x] Two profiles on one device share no data: mastery, history, schedule, reviews, XP, settings or world.
- [x] A profile exported on one device imports completely on another. Importing twice changes nothing.
- [x] Storage is used only through the `ProfileStore` interface, shown by an in-memory version passing the same tests.
- [x] Each profile keeps its own language. Switching mid-session keeps the activity, the typed answer and all progress.
- [x] Updating from the previous build preserves all progress.
- [x] A complete session works offline.
- [x] The Android app passes the same session, profile and storage tests as the web app.
- [x] Closing the Android app from the system at any point loses at most the last moments of typing.
- [x] The automatic backup restores a profile after its database is deleted.
- [x] A profile moves from web to Android and back with nothing lost.
- [x] Fractions, powers, roots and negative numbers can be entered by touch, without switching keyboards.
- [x] Publicly deployed to GitHub Pages.
- [ ] Installed successfully on Windows, Android and iOS. *Needs a person: see the [checklist](TESTING.md#checklist-for-installing-the-web-app).*
- [x] An illustrated [user guide](guide/README.md) in both languages covers installing, profiles, daily use, backup and moving devices.
- [ ] A non-technical person can follow it unaided. *Needs a person.*

## Phase 5: History and progress

- [x] The calendar shows completed, partial and missed days, neutrally.
- [x] Every displayed number matches a replay of the log.
- [x] Knowledge map shows all six mastery states, and works by touch at 360 px.
- [x] Measured performance, estimated mastery, estimated retention, readiness and official scores are visibly distinct.

## Phase 6: Gamification and world

- [x] 1,000 repeated easy answers earn 0 XP.
- [x] Session plans are identical with gamification on and off.
- [x] The world is identical after export and import.
- [ ] The world meets the memory target on Android. Met on the Android 14 emulator, not on Android 17: see [the measurements](ARCHITECTURE.md#performance-targets). *Needs a real phone to decide.*

## Phase 6B: Complete lessons

**Approved on 2026-12-29**, with a stop after the samples. It comes before Phase 7 because about 600 concepts will follow this format, and adding a part to all of them later would mean writing and checking them twice. The format is in [CONTENT_FORMAT](CONTENT_FORMAT.md#complete-lessons-format-11), and the design in [ARCHITECTURE](ARCHITECTURE.md#complete-lessons).

**Step 1: format, app, engine and three samples**

- [x] Format 1.1 has its schema and checks, and a broken fixture fails each new check.
- [x] Three concepts from different kinds of subject are complete: quadratic functions, mechanical energy and the abolition of slavery. Each has at least one figure. The cost per concept is measured.
- [x] Any topic opens at any time, offline, in both languages and styles, and its lesson shows no question.
- [x] Assigned lessons count toward the 60 minutes, and chosen ones do not: see the [exact rules](ARCHITECTURE.md#what-counts-as-study-time).
- [x] "I don't know yet" leads straight to the lesson.
- [x] A student who always fails never reads a text again under the message of a different path, in any published concept. Tested with the real content.
- [x] The lesson says how its content was checked, and an error can be reported after any answer.
- [x] Opening lessons never raises mastery or earns XP.
- [x] The app contacts no other server unless the student taps a link. The Android app still has no internet permission.
- [x] Engine configuration 3 is compared with configuration 2 [at equal reliability](ADAPTIVE_ENGINE.md#calibration), on unused seeds. False mastery does not rise.
- [x] Logs, copies and progress from before the update keep working.

**Stop here. The owner reviews the three samples.**

- [ ] **The owner approves the samples, or asks for changes.** Only an explicit answer counts.

Until then:

- The work stays on the branch `phase-6b`. It is not merged, so the public app does not change.
- The other 22 concepts are not touched, and Phase 7 does not start.
- If changes are asked for, only the three samples and the format change, and the review repeats.

**Step 2: the other 22 seed concepts**, after that approval

- [ ] After a wrong choice, the student reads why that option is wrong, for every wrong option of all 25 concepts.
- [ ] All 25 are complete, pass the new checks, and are `cross_checked` again by independent AI agents.
- [ ] Search words were tried in both languages, and the results are about the concept.

## Phase 7: ENEM content, essays and simulations

- [ ] Every ENEM knowledge object is mapped, and coverage is shown per area.
- [ ] Every published item is `cross_checked` or better, in both languages.
- [ ] Every concept is a [complete lesson](CONTENT_FORMAT.md#complete-lessons-format-11).
- [ ] Essay training covers all five competencies, with full 60-minute essay sessions.
- [ ] Essay feedback is labelled as unofficial.
- [ ] Full-length simulations are optional and only started by the student.

Fuvest and ITA levels are added to concepts here whenever they fit naturally.

## Phase 8: Fuvest and ITA completion

- [ ] Remaining syllabus items are mapped and written, in both languages.
- [ ] Blueprints match the then-current editais.

This phase fills gaps in coverage. It is **not** a gate: advanced material is available from Phase 2 onward.

## Phase 9: Hardening

- [ ] All [performance targets](ARCHITECTURE.md#performance-targets) are met on a mid-range Android phone, and the app runs well on an ordinary laptop.
- [ ] A 60-minute session on Android shows no growing memory use or unusual battery drain.
- [ ] TalkBack can complete a session.
- [ ] Startup stays under 2 seconds with a simulated three-year history.
- [ ] Every past data version migrates, for every profile, with no lost events.
- [ ] Full accessibility and license audits pass.

## Phase 10: Google Play distribution

The web app does not wait for this phase. Requirements are in [ARCHITECTURE](ARCHITECTURE.md#google-play).

- [ ] Every Play requirement is rechecked against official pages.
- [ ] The owner has created the account, and approved the application id, name, audience and store listing.
- [ ] CI builds a signed AAB from a tagged version. The key is not in the repository, and its offline copy has been tested.
- [ ] Privacy policy, Data Safety, content rating and store listing are complete, in both languages, and match what the app does.
- [ ] The required closed test is finished, and its problems are resolved.
- [ ] An update installed over the previous version keeps every profile intact.
- [ ] **The owner gives final approval, then the app is published in stages.**
