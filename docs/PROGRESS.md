# Progress

Short handoff between sessions. Keep it under one page: move finished detail to git history.

## Now

- **Phases 4, 5 and 6 are built**: daily sessions, student profiles and copies; History and Progress; XP, achievements and a world that grows with what is mastered. The web app is public at <https://queirozzzzzzzzzz.github.io/mentarium/>.
- **Now waiting: the owner's review of three sample lessons** ([Phase 6B, step 1](ROADMAP.md#phase-6b-complete-lessons)): `mat.funcao.quadratica`, `fis.energia.mecanica` and `his.brasil.abolicao`. The format, the app and the engine for complete lessons are built, on the branch `phase-6b`, not merged. **Do not touch the other 22 concepts, merge, or start Phase 7 before an explicit approval.**
- **To review:** on the branch, run `npm run build && npm run preview`, open `localhost:4173/mentarium/`, then **Topics**. Lessons show no questions.
- **After approval:** merge, then step 2 (22 concepts, about 15k tokens each). Only then Phase 7.
- **Waiting for a person:** the [phone checklist](TESTING.md#checklist-for-a-real-phone), the [installation checklist](TESTING.md#checklist-for-installing-the-web-app) on Windows, Android and iOS, and the [content review](#for-human-review). All 25 concepts are `cross_checked` by AI only.
- **Two of the engine's initial targets are still not met in simulation:** time spent on known material (25%, target 5%), and beating random choice for students already at ENEM level. A second attempt changed nothing in the engine, because its gain disappeared at equal reliability. Read [what was tried](ADAPTIVE_ENGINE.md#calibration) before trying again.
- **Memory:** within the 200 MB target on the Android 14 emulator, above it on Android 17 (up to 226 MB). See [the measurements](ARCHITECTURE.md#performance-targets). Measure on the real phone before changing anything.

## What exists

- `src/study` runs a session on top of the engine, `src/app` opens profiles and joins them with storage, and `src/ui` shows it. Start reading at `src/main.tsx`.
- `src/progress` computes History and Progress from the log, and `src/world` computes XP, achievements and the world. The engine reads neither.
- With 25 concepts, only the first stages of the world can be reached.
- An Android debug APK, built by CI and checked on emulators. See [how to install it](TESTING.md#installing-a-test-build).
- No published question uses several steps yet. The app supports them, tested with an invented one.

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
| 2026-12-27 | Automatic backups are restored without asking, because restoring only adds. |
| 2026-12-27 | One window at a time uses a profile, except on Android, where the newest page always takes over. Each copy of a profile numbers its events apart. |
| 2026-12-27 | The world is one landscape rendered at six stages, with a region per area. Stages follow how many levels were mastered, not a share of the content. |
| 2026-12-29 | Phase 6B approved, with a stop after three samples. |
| 2026-12-29 | A new topic starts with a question, and "I don't know yet" opens the lesson at once. |
| 2026-12-29 | Lessons assigned by the engine count toward the 60 minutes. Lessons opened by choice do not. |
| 2026-12-29 | Any topic can be opened at any time, whatever the plan says. |
| 2026-12-29 | Engine configuration 3: chooses unread texts first. Equal to configuration 2 in simulation. |

## Open questions

- Are the three sample lessons good enough to be the model for the others? Length, tone, figures and search words.
- Should the 5% target for time on known material be replaced? Reliable proof seems to need more. The owner decides.
- Which real Android phone will be used for testing, and its Android version and memory?
- Is the name "Mentarium" free to use on Google Play and as a trademark?
- What does the *ECA Digital* require of a free educational app without data collection?
- Does IndexedDB survive low storage and phone transfer in the Android app? Needs a real phone. The automatic backup covers low storage.
- ENEM 2027 dates and rules: check when Inep publishes the edital.
- USP weights for ENEM 2027 results: check the next ENEM-USP resolution.
- Fuvest 2028 question counts: confirm in the official manual.
- Whether Inep's CC BY-ND license covers exam PDFs: consider asking Inep.
- Who can do the [human review](#for-human-review)?
