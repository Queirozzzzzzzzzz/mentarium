# Progress

Short handoff between sessions. Keep it under one page: move finished detail to git history.

## Now

- **Phase 2 is built**: content format 1.0, compiler, checks and 25 seed concepts with 87 items, in both languages.
- **One Phase 2 item is open:** the seeds are `machine_checked`, not `cross_checked`. The author also answered them a second time, calculating the numeric ones by other methods, and everything agreed, but that is not an independent check. See [validation status](CONTENT_FORMAT.md#validation-status).
- **Waiting for the owner:** the [checklist on a real phone](TESTING.md#checklist-for-a-real-phone), and a decision on who does the independent check.
- **Next:** Phase 3, the adaptive engine. It needs the owner's go-ahead, but not the two items above.

## What exists

- Home, study and settings screens, in pt-BR and en-US, in two visual styles (Modern by default, and Frutiger Aero), light and dark.
- The study screen runs two sample activities from `src/ui/preview/`. They are temporary: Phases 3 and 4 replace them. The seed content ships with the app but no screen shows it yet. There is no engine, profile or saved progress.
- History, Progress and World open a "still being built" message.
- Preferences are saved in `localStorage` through `PreferenceStore`. Phase 4 moves them into student profiles. A half-finished activity is kept in memory only, so it is lost if the app is closed.
- An Android debug APK, built by CI and checked on emulators. See [how to install it](TESTING.md#installing-a-test-build).
- The web app was tested in Chromium only. Real Windows, Android and iOS installs of the PWA are checked in Phase 4, after deployment.

## Known limits on Android

- With a WebView older than 140, the strips behind the system bars take the phone's light or dark colour, not the app's.
- With Android 10, only the installation and the message about an outdated WebView were tested. Emulators there have no newer WebView.

## Phase 3 starting point

1. Read ADAPTIVE_ENGINE, and the simulated students in TESTING.
2. `src/knowledge/content.ts` has the types the engine reads. `src/exercises` creates and checks items.
3. Always pass an item through `instantiate(item, seed)`: it mixes the item id into the seed, so options do not follow one pattern.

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

## Open questions

- Which real Android phone will be used for testing, and its Android version and memory?
- Is the name "Mentarium" free to use on Google Play and as a trademark?
- What does the *ECA Digital* require of a free educational app without data collection?
- Does IndexedDB survive low storage and phone transfer in the Android app? Test in Phase 4.
- ENEM 2027 dates and rules: check when Inep publishes the edital.
- USP weights for ENEM 2027 results: check the next ENEM-USP resolution.
- Fuvest 2028 question counts: confirm in the official manual.
- Whether Inep's CC BY-ND license covers exam PDFs: consider asking Inep.
- Who can review humanities and essay content?
- Who does the independent check of the seeds: a separate AI session given only the sheets, or a person?
