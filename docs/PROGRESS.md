# Progress

Short handoff between sessions. Keep it under one page: move finished detail to git history.

## Now

- **Phase 0 is complete.** The repository contains documentation and licenses only.
- **Next:** Phase 1, waiting for the owner's approval.

## Phase 1 starting point

1. Scaffold Vite, React and TypeScript 6.0.x. Pin exact versions.
2. Add lint with module boundaries, Vitest, Playwright, axe and CI.
3. Add `src/i18n`: typed catalogs, detection, formatting, completeness checks.
4. Build the scene, glass card and main button, then the study screen and language setting.
5. Show both screens to the owner and wait for approval.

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

## Open questions

- ENEM 2027 dates and rules: check when Inep publishes the edital.
- USP weights for ENEM 2027 results: check the next ENEM-USP resolution.
- Fuvest 2028 question counts: confirm in the official manual.
- Whether Inep's CC BY-ND license covers exam PDFs: consider asking Inep.
- Who can review humanities and essay content?
