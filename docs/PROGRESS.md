# Progress

Short handoff between sessions. Keep it under one page: move finished detail to git history.

## Now

- **Phase 1 is built and passes its automated checks. It is waiting for the owner's visual approval** of the home and study screens.
- **Also open in Phase 1:** the Android build check, added on 2026-12-27 and not started. No native project or Capacitor dependency exists yet.
- **Next:** visual approval, then the Android build check, then Phase 2. Each needs the owner's go-ahead.

## What exists

- Home, study and settings screens, in pt-BR and en-US, day and night.
- The study screen runs two sample activities from `src/ui/preview/`. They are temporary: Phase 2 and 3 replace them. There is no engine, content pipeline, profile or saved progress yet.
- History, Progress and World open a "still being built" message.
- Preferences are saved in `localStorage` through `PreferenceStore`. Phase 4 moves them into student profiles.
- Installation and offline use were tested in Chromium only. Real Windows, Android and iOS installs are checked in Phase 4, after deployment.

## Android build check starting point

1. Add Capacitor 9 with only its core, CLI and Android packages. Pin exact versions.
2. Add an Android build mode: base path `/`, no service worker, separate output folder.
3. Generate `android/`, extend `.gitignore` for keys and build output, and set Android 10 as the minimum.
4. Build and test in GitHub Actions. The development computer has no Android SDK and about 40 GB free, so a local Android Studio is optional.
5. Raise standard buttons from 46 to 48 px, to meet the touch rule in VISUAL_IDENTITY.

## Phase 2 starting point

1. Finalize the content schema, starting from the example in CONTENT_FORMAT.
2. Build the compiler and checks, with deliberately broken fixtures.
3. Write one concept from start to finish and measure its cost before writing the rest of the seed.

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

## Open questions

- Final application id: permanent once published. A custom domain would allow a shorter one.
- Which real Android phone will be used for testing, and its Android version and memory?
- Is the name "Mentarium" free to use on Google Play and as a trademark?
- What does the *ECA Digital* require of a free educational app without data collection?
- Does IndexedDB survive low storage and phone transfer in the Android app? Test in Phase 4.

- ENEM 2027 dates and rules: check when Inep publishes the edital.
- USP weights for ENEM 2027 results: check the next ENEM-USP resolution.
- Fuvest 2028 question counts: confirm in the official manual.
- Whether Inep's CC BY-ND license covers exam PDFs: consider asking Inep.
- Who can review humanities and essay content?
