# Testing

## Layers

| Layer | Tool | Covers |
|---|---|---|
| Unit | Vitest | Mastery updates, scoring, answer checking, migrations |
| Property | Vitest, with histories from our own seeded random numbers | Rules that must hold for any history |
| Simulation | Vitest | Long-term behaviour of the engine with simulated students |
| Content | `tools/` validators | Every concept file |
| End-to-end | Playwright | Real sessions, reload recovery, offline, responsive layouts |
| Android | Emulators in CI, plus a real phone | Native build, offline start, lifecycle, backup, performance |
| Accessibility | axe and manual checks | Every screen, in both styles, light and dark |

Fast layers run on every push. Independent suites run in parallel.

## Android

- The browser tests remain the main suite, since the interface is the same. Android tests cover only what differs, plus one real session.
- `tools/android-check.ts` installs the APK, turns on airplane mode and uses the app: both styles and languages, system bars, a session chosen by the engine, a lesson with an outside search, keyboard, rotation, back button, leaving and returning, a forced stop inside a question, update, the end of the 60 minutes, a copy coming from the web and going back, and the automatic backup after the databases are deleted. It also lists permissions and records size, memory and startup time. Finally, it plays one simulated year inside the app, times the engine, and compares every choice with the computer's.
- CI runs it on emulators with Android 10, 14 and the newest version. A tablet size is added in Phase 9.
- The Android 10 emulator has a factory WebView too old for Mentarium and cannot update it without a Play Store account. There, CI checks only that the app installs and explains how to update. Using the app on Android 10 needs a real phone.
- `tests/shared/storage.ts` holds the checks that every `ProfileStore` must pass. They run in memory (Vitest), on IndexedDB in Chromium (Playwright) and inside the Android WebView.
- `tests/shared/answers.ts` works out the right answer of any question from what the screen says about it (`data-activity`), so tests study real activities instead of fixed samples.
- Emulators cannot judge speed, memory or touch comfort. Those need a real mid-range phone, at least at the end of Phases 4, 6 and 9.
- Each release is installed over the previous one, with real-sized data, before it is published.

### Installing a test build

Every run of the CI workflow produces an artifact named `mentarium-debug-apk`. It is for testing only: it is signed with a test key, not the future Google Play key, and can be inspected by a connected computer.

With a computer, which avoids Android's checks on unregistered developers:

1. On the phone, open **Settings → About phone** and tap **Build number** seven times. Then turn on **USB debugging** in **Developer options**.
2. On the computer, install Google's [platform tools](https://developer.android.com/tools/releases/platform-tools) and connect the phone by USB. Accept the prompt on the phone.
3. Run `adb install -r mentarium-debug.apk`.

`-r` updates an installed copy and keeps its data. If Android reports different signatures, the installed copy is from before Phase 2, or from a fork: uninstall it first, which erases the app's data. Since Phase 2 every build uses the same key. CI reads it from the encrypted secret `ANDROID_DEBUG_KEYSTORE` and fails if the certificate differs. The owner keeps the original file outside the repository, and should back it up.

### Checklist for a real phone

- [ ] Opens in airplane mode, in both styles, light and dark.
- [ ] Text is comfortable to read, and buttons to tap. Clock and battery icons are readable.
- [ ] The keyboard never hides the question or the answer field.
- [ ] The back button or gesture closes settings, then pauses the session, then leaves.
- [ ] Switching apps, locking the screen and rotating keep the typed answer.
- [ ] Style, language and progress are still there after closing the app completely, and after installing a newer build with `-r`.
- [ ] A whole daily session is comfortable, and the symbol keys work without closing the keyboard.
- [ ] **Settings → Save a copy** opens the share sheet, and the file arrives. **Open a copy** finds it on another device.
- [ ] Aero's scenery moves smoothly, and the phone does not get warm.
- [ ] Note the phone model, Android version, memory, and the WebView version from **Settings → Apps → Android System WebView**.

### Checklist for installing the web app

On Windows (Edge or Chrome), Android (Chrome) and iPhone (Safari), following only the [guide](guide/README.md):

- [ ] It installs, opens from its icon, and works in airplane mode.
- [ ] A session continues after closing the app completely.
- [ ] Moving a copy between two of these devices keeps everything.
- [ ] Someone without technical knowledge can do all of this with the guide alone.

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
| Strong maths, weak humanities | Almost no elementary maths; Fuvest or ITA problems appear; most new learning is outside maths |
| Masters most ENEM content | Quickly confirmed; most time goes to gaps and advanced levels |
| Strong start, poor retention | More reviews and shorter intervals; new learning continues |
| Irregular attendance | Re-prioritized plan; no backlog spike |
| Changing learning speed | Pace adapts within a few sessions, both ways |
| Lucky guesser, who also learns slowly | False mastery stays below 10%; gets numeric or unfamiliar items |
| Missing one prerequisite | The prerequisite is found and repaired, then the topic resumes |

`npm run simulate` prints every measurement for every student, `-- sweep` compares mastery thresholds, and `-- set mastery.ready=0.7` tries a change. Add `--rereading 0.33` to make each new reading of the same text teach a third of the one before. Add `--seeds 11,12` or `--students beginner,nearlyReady` to choose what runs. Settings are chosen on seeds 1 to 5, and confirmed on others. A run of one student takes about 3 seconds. The students are in `tools/simulation/student.ts`, on an invented curriculum of 300 concepts, because 25 real ones would run out within weeks. Their model differs from the engine's on purpose, and new learning fades quickly.

Baselines for comparison: a fixed weekly schedule, and random selection.

Results on 2026-12-27 with engine configuration 2, after 180 days, on average over four random seeds that were not used to choose the settings:

| Student | False mastery when claimed | False at the end | Time on what was known | Knowledge per hour: engine | Fixed schedule | Random |
|---|---|---|---|---|---|---|
| Beginner | 2.4% | 0.8% | 28% | **0.76** | 0.29 | 0.09 |
| Strong maths | 2.4% | 1.1% | 26% | **0.46** | 0.29 | 0.31 |
| Masters most ENEM content | 0.1% | 0.2% | 29% | 0.15 | 0.00 | 0.15 |
| Poor retention | 0.6% | 2.5% | 25% | 0.12 | −0.30 | **0.15** |
| Irregular attendance | 1.4% | 2.9% | 22% | **0.69** | 0.07 | −0.02 |
| Changing speed | 2.3% | 1.6% | 25% | **0.62** | 0.32 | 0.36 |
| Lucky guesser | 11.3% | 1.5% | 20% | **0.35** | 0.09 | 0.01 |
| Missing prerequisite | 0.7% | 1.0% | 26% | **0.25** | 0.03 | 0.24 |

- **Met:** false mastery at the end below 10% for every student. More knowledge per hour than a fixed schedule for every student. More than random selection for six of eight. No day over 60 minutes.
- **Not met:** beating random selection for two students, one tied and one slightly behind; and spending under 5% of the time on what is already known. For the lucky guesser, false mastery at the moment of the claim is 11%, just over the limit. Later questions correct it. See [the limitations](ADAPTIVE_ENGINE.md#limitations).
- **Confirmed** on 2026-12-29 with seeds 201 to 204, also unused before: false at the end 1.2% on average and 3.5% at most, 24.9% of the time on what was known, and no day over 60 minutes. The same two students do not beat random selection: 0.15 against 0.16, and 0.13 against 0.17. With `--rereading 0.33` they get 0.15 against 0.14, and 0.11 against 0.11. The targets are judged without that option.
- The tests in `tests/unit/engine/students-*.test.ts` check the behaviours in the first table. Their limits were set after seeing the first results, and then confirmed with two other random seeds.

Simulations validate the logic, not the teaching. Only real delayed-recall data can do that.

## Requirement coverage

| Requirement | Where |
|---|---|
| Session generation, skipping, difficulty, gaps, prerequisites, missed days, time limits | Simulation, property |
| Reviews and long-term retention | Unit, simulation |
| Persistence, recovery, migrations, profiles, updates, offline | Unit, property, end-to-end |
| Answer validation and curriculum integrity | Content validators |
| Progress accuracy | Unit, and end-to-end: the screen is compared with a replay of the stored log |
| XP integrity, world persistence | Property, and end-to-end: the picture is compared before and after moving to another device |
| Translation completeness | Type checking, content validators |
| Language detection, number entry and switching | Unit, end-to-end in both languages |
| Responsive design and accessibility | End-to-end, axe |
| Android lifecycle, backup, packaging and performance | Android, real phone |

## Visual review

Automated tests cannot judge appearance. `npm run screenshots` captures both styles. Aero is compared with period references using the checklist in [VISUAL_IDENTITY](VISUAL_IDENTITY.md#the-test), and the owner approves both styles.
