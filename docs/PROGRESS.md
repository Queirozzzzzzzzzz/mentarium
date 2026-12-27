# Progress

Short handoff between sessions. Keep it under one page: move finished detail to git history.

## Now

- **Phase 1 is built and passes its automated checks. It is waiting for the owner's visual approval** of the home and study screens.
- **Next:** Phase 2, only after that approval.

## What exists

- Home, study and settings screens, in pt-BR and en-US, day and night.
- The study screen runs two sample activities from `src/ui/preview/`. They are temporary: Phase 2 and 3 replace them. There is no engine, content pipeline, profile or saved progress yet.
- History, Progress and World open a "still being built" message.
- Preferences are saved in `localStorage` through `PreferenceStore`. Phase 4 moves them into student profiles.
- Installation and offline use were tested in Chromium only. Real Windows, Android and iOS installs are checked in Phase 4, after deployment.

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

## Open questions

- ENEM 2027 dates and rules: check when Inep publishes the edital.
- USP weights for ENEM 2027 results: check the next ENEM-USP resolution.
- Fuvest 2028 question counts: confirm in the official manual.
- Whether Inep's CC BY-ND license covers exam PDFs: consider asking Inep.
- Who can review humanities and essay content?
