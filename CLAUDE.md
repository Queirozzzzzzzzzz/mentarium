# Mentarium: guide for Claude Code

Local-first adaptive tutor (ENEM, Fuvest, ITA) with two visual styles: Modern (default) and an authentic Frutiger Aero. One web codebase: PWA everywhere, plus an Android app through Capacitor. No backend.

## Resume here

1. Read [docs/PROGRESS.md](docs/PROGRESS.md): current phase, next step, open questions.
2. Read that phase's section in [docs/ROADMAP.md](docs/ROADMAP.md).
3. Open other docs only when the task touches them:

| Task | Doc |
|---|---|
| Modules, storage, stack, Android, Google Play | [ARCHITECTURE](docs/ARCHITECTURE.md) |
| Mastery, scheduling, reviews | [ADAPTIVE_ENGINE](docs/ADAPTIVE_ENGINE.md) |
| Why a teaching choice was made | [LEARNING_SCIENCE](docs/LEARNING_SCIENCE.md) |
| Exam facts, weights, coverage | [CURRICULUM](docs/CURRICULUM.md) |
| Writing content, licensing | [CONTENT_FORMAT](docs/CONTENT_FORMAT.md) |
| Any UI work | [VISUAL_IDENTITY](docs/VISUAL_IDENTITY.md) |
| XP, achievements, world | [GAMIFICATION](docs/GAMIFICATION.md) |
| Tests, simulated students | [TESTING](docs/TESTING.md) |
| Help for students, in both languages | [guide](docs/guide/README.md) |

## Commands

| Command | Use |
|---|---|
| `npm run dev` | Development server |
| `npm run check` | Everything CI runs. Must pass before a commit |
| `npm test` / `npm run test:e2e` | Unit tests / browser tests (needs a build) |
| `npm run content` | Check `content/` and report sizes. Also `-- stamp <id>` and `-- sheet <id>`: see CONTENT_FORMAT |
| `npm run simulate` | Test the engine on simulated students. Also `-- sweep` and `-- set`: see TESTING. Run after any change to `src/engine` |
| `npm run build && npm run preview` | Production build at `localhost:4173/mentarium/` |
| `npm run build:android` | Web build for Android, copied into `android/`. CI makes the APK and tests it on emulators |
| `npm run screenshots` | Review images in `screenshots/` (needs `preview` running) |
| `npm run scene` | Re-render the landscape, or with `-- --world` the student's world. Needs Chrome and Vulkan; add `-- --draft` for speed |

## Rules that must not be broken

- Never schedule more than 60 active minutes per day, and never raise workload automatically.
- Never make the student study what they have demonstrably mastered.
- Never gate advanced material on overall ENEM readiness. Progress is per concept.
- Everything needed to learn a concept is inside the app and works offline. Outside resources are optional.
- Engine code is pure and deterministic: clock and random seed are passed in; no DOM, React or storage imports.
- The event log is the source of truth. Everything else must be rebuildable from it.
- Every stored item belongs to one student profile. Profiles never share data.
- Changing language never affects progress or what is studied.
- App updates must preserve all student progress.
- Engine numbers live in one config file and are hypotheses to test, not constants.
- Never fabricate official questions, answer keys, citations or statistics.
- Never show an estimate as an official score.
- Only `src/platform` may import `@capacitor/*`. Never change the Android app's web address: it would strand student data.
- Never commit study data, backups, credentials, signing keys or build output.

## Conventions

- UI and educational content exist in pt-BR and en-US. No user-facing text in code: see [Internationalization](docs/ARCHITECTURE.md#internationalization).
- Code, technical docs and commit messages in English.
- Update `README.md` and `README.pt-BR.md` together, and also the two files of `docs/guide`.
- Every screen works in both visual styles. Colours and materials live only in `src/design/styles`.
- `src/design`, `src/i18n`, `src/persistence` and `src/platform` stay free of academic logic: see [Reusable parts](docs/ARCHITECTURE.md#reusable-parts).
- Prefer deleting to abstracting. Justify every new runtime dependency in ARCHITECTURE.
- Write content one concept file at a time. Do not load the whole curriculum into context.
- Each fact lives in one doc. Link to it instead of repeating it.
- Commit per completed milestone, after checks pass. Never force-push.
- Do not start the next phase without the owner's approval.
- At the end of a session, update `docs/PROGRESS.md`.
