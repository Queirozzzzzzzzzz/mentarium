# Progress

Short handoff between sessions. Keep it under one page: move finished detail to git history.

## Now

- **Phase 3 is built**: the adaptive engine, reviews, and the simulated students that test it. No screen uses it yet.
- **The 25 seed concepts are `cross_checked` by AI, not by people.** See [validation status](CONTENT_FORMAT.md#validation-status) and [what needs a person](#for-human-review).
- **Two of the engine's initial targets are not met in simulation:** time spent on known material, and beating random choice for students already at ENEM level. See [the results](TESTING.md#simulated-students).
- **Waiting for the owner:** the [checklist on a real phone](TESTING.md#checklist-for-a-real-phone), which also includes uninstalling any copy from before Phase 2 once.
- **Next:** Phase 4, the guided daily session. It needs the owner's go-ahead.

## What exists

- Home, study and settings screens, in pt-BR and en-US, in two visual styles (Modern by default, and Frutiger Aero), light and dark.
- The study screen runs two sample activities from `src/ui/preview/`. They are temporary: Phase 4 replaces them with the engine's choices.
- `src/engine` turns an event log into the next activity and its reason. Nothing is stored yet: profiles and IndexedDB come in Phase 4.
- History, Progress and World open a "still being built" message.
- Preferences are saved in `localStorage` through `PreferenceStore`. Phase 4 moves them into student profiles. A half-finished activity is kept in memory only, so it is lost if the app is closed.
- An Android debug APK, built by CI and checked on emulators. See [how to install it](TESTING.md#installing-a-test-build).
- The web app was tested in Chromium only. Real Windows, Android and iOS installs of the PWA are checked in Phase 4, after deployment.

## For human review

AI review found no wrong answer key, and its corrections are applied. These points still need a person:

| Who | What |
|---|---|
| History teacher | `his.brasil.abolicao`: whether the slave trade fell or kept rising just after 1831, where sources conflict. `his.brasil.vargas`: the sentence about the Estado Novo, and women's vote in 1932 "in the whole country" as a first |
| ENEM essay specialist | `red.proposta-de-intervencao`: which part of the workshop proposal is means and which is detail |
| Literature teacher | `lit.machado.narrador`: the reading in `contos-de-reis` |
| Fluent teachers | The original Spanish and English passages |
| Teachers of each subject | Difficulty levels. The AI reviewers disagreed on some, such as `trenzinho` and `atomos-de-hidrogenio` |
| Anyone with the official matrix | Relevance weights and ENEM skill codes, which are editorial |

## Known limits on Android

- With a WebView older than 140, the strips behind the system bars take the phone's light or dark colour, not the app's.
- With Android 10, only the installation and the message about an outdated WebView were tested. Emulators there have no newer WebView.

## Phase 4 starting point

1. Read Persistence and Internationalization in ARCHITECTURE, and `src/core/events.ts`.
2. The loop is `planNext(state, graph, now)`, then events, then `apply(state, event, graph)`. `tools/simulation/run.ts` is a complete example. At startup, `replay` the log.
3. Build the graph from concepts that pass `isPublished`. Always pass an item through `instantiate(item, seed)`, with the seed of the activity.
4. The interface must stop at 60 active minutes, even inside an activity: the engine only refuses to start one that may not fit.
5. `src/ui/reasons.ts` gives the message for each reason.
6. Add the license of `ts-fsrs` to `public/third-party-licenses.txt` when the app first ships it.

## Decisions

| Date | Decision |
|---|---|
| 2026-12-27 | Primary target ENEM 2027 for Computer Science at USP, plus Fuvest and ITA. English. |
| 2026-12-27 | Longer horizon instead of more daily study. 60 minutes is a hard limit. |
| 2026-12-27 | Advanced levels open per concept. No global ENEM gate. |
| 2026-12-27 | 0.85 mastery threshold and 35% review share are adjustable starting points. |
| 2026-12-27 | Full 60-minute essay or problem sessions allowed. Full simulations optional. |
| 2026-12-27 | Templates preferred over static items. |
| 2026-12-27 | MIT for code, CC BY-SA 4.0 for original content, third-party material excluded. |
| 2026-12-27 | Content pipeline moved before the engine. Mastery and reviews built together. |
| 2026-12-27 | Independent local profiles, one database each. Profile export and import by event merge. Sync possible later, not planned. |
| 2026-12-27 | Interface and content in pt-BR and en-US. English is the fallback. Content logic is written once, with text per language. |
| 2026-12-27 | Scenery is a 3D landscape rendered offline to static images. |
| 2026-12-27 | Keep generic parts reusable for Linguarium and Cantarium, without a shared package. |
| 2026-12-27 | Android through Capacitor 9, from the same code as the web app. PWA kept for every platform. |
| 2026-12-27 | IndexedDB on all platforms, plus automatic backup files on native. No SQLite unless tests justify it. |
| 2026-12-27 | Android cloud backup off, to keep study data on the device. |
| 2026-12-27 | Phases keep their numbers. Phase 10 added for Google Play. |
| 2026-12-27 | Two visual styles: Modern by default, Frutiger Aero as an option. Light and dark are independent of the style. |
| 2026-12-27 | Android application id: `io.github.queirozzzzzzzzzz.mentarium`. |
| 2026-12-27 | The Android app has no internet permission. |
| 2026-12-27 | Modern style approved. |
| 2026-12-27 | Text markup uses `[[name]]`, because braces belong to LaTeX and `$` to reais. |
| 2026-12-27 | Test APKs are signed with one permanent key, kept outside the repository. |
| 2026-12-27 | Engine configuration 1. Mastery threshold 0.85, confirmed by the [sweep](ADAPTIVE_ENGINE.md#calibration). |
| 2026-12-27 | A level opens when the easier ones are probably sufficient, not fully proven. |
| 2026-12-27 | The engine learns how well lessons work for each student. It cut false mastery for slow learners from about 27% to 9%. |
| 2026-12-27 | Engine maths gives the same bits in every browser. |

## Open questions

- Which real Android phone will be used for testing, and its Android version and memory?
- Is the name "Mentarium" free to use on Google Play and as a trademark?
- What does the *ECA Digital* require of a free educational app without data collection?
- Does IndexedDB survive low storage and phone transfer in the Android app? Test in Phase 4.
- ENEM 2027 dates and rules: check when Inep publishes the edital.
- USP weights for ENEM 2027 results: check the next ENEM-USP resolution.
- Fuvest 2028 question counts: confirm in the official manual.
- Whether Inep's CC BY-ND license covers exam PDFs: consider asking Inep.
- Who can do the [human review](#for-human-review)?
