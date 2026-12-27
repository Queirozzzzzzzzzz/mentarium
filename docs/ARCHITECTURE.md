# Architecture

A static, single-package TypeScript web app. No backend.

## Stack

| Concern | Choice | Reason |
|---|---|---|
| App | React 19, Vite 8, `vite-plugin-pwa` | Static hosting, offline support |
| Language | TypeScript 6.0.x | On 2026-12-27, `typescript-eslint` required `<6.1`, which rules out TypeScript 7 |
| Storage | IndexedDB through `idb` | Few stores and simple queries, so Dexie is unnecessary |
| Spaced repetition | `ts-fsrs` behind our own interface | Maintained, MIT, replaceable |
| Maths | KaTeX; small custom SVG plotter | Avoids a heavy graphing library |
| Content | YAML compiled to JSON, validated with Zod | In JSON, an unescaped `\frac` silently becomes a form feed |
| Languages | Small typed `src/i18n` module and the browser's `Intl` | Two languages need no library; missing messages become type errors |
| Tests | Vitest, fast-check, Playwright, axe | Unit, property, end-to-end, accessibility |

Versions are pinned exactly. `idb`, `ts-fsrs`, KaTeX, Zod and fast-check are added in the phase that first needs them. There is no state library or router: the app has few screens, and React's built-ins are enough.

## Modules

```
content/          curriculum, exam blueprints, sources (data only)
tools/            content compiler, validators, student simulator
src/core          events, clock, seeded random numbers, shared utilities
src/engine        mastery, diagnosis, retention, scheduler
src/knowledge     knowledge graph, content loading
src/exercises     templates, answer checking
src/exams         blueprints, assessments, simulations
src/persistence   storage, migrations, backup
src/progress      history and metrics
src/world         XP, achievements, world state
src/i18n          message catalogs, language detection, formatting
src/aero          Frutiger Aero design system: materials, controls, scenery
src/ui            Mentarium's screens and message catalogs
```

Folders appear when first needed. Dependency rules, enforced by `eslint.config.js` and tested in `tests/unit/boundaries.test.ts`:

- `core` imports nothing from other modules.
- `engine`, `knowledge`, `exercises`, `exams`, `progress` and `world` are pure. They never import React, the DOM or `persistence`.
- `aero` and `i18n` import nothing from the project, and `persistence` never imports the interface.
- Only `ui` and `aero` import React.
- Only `ui` imports `i18n`. Other modules return ids and values, never display text.
- `world` reads engine results. The engine never reads `world`, so gamification can be switched off safely.

## Reusable parts

Two future apps, Linguarium (languages) and Cantarium (singing), may reuse parts of this one. For now that means only keeping them free of academic logic. There is no shared package: extract one when a second app actually exists.

| Part | Depends on | Specific to Mentarium |
|---|---|---|
| `src/aero` | React, Open Sans font set by the app | Nothing. Text and scenery images are passed in |
| `src/i18n` | Browser `Intl` | The supported languages, in `locale.ts` and `number.ts` |
| `src/persistence/preferences.ts` | A `Storage`-like object | Nothing. The storage key is passed in |
| `tools/scene` | Playwright, Chrome with Vulkan | The landscape itself. Output is plain images |
| PWA setup in `vite.config.ts` | `vite-plugin-pwa` | Name, base path, colours |

Not reusable yet: `StudyScreen` mixes its generic frame (pause, progress, feedback) with exercise types. Split it in Phase 4, when real activity types show where the line belongs. History, progress and gamification follow the same rule when built.

## Event log

The source of truth is an append-only list of events: `session_started`, `activity_presented`, `answer_submitted`, `hint_used`, `explanation_viewed`, `session_paused`, `session_completed`, `settings_changed`.

Each event has an id, timestamp, schema version, content version and engine version. Mastery, reviews, history, XP and world are computed from the log, with a cached snapshot for fast startup.

Benefits:

- Reload recovery: replay up to the last saved event.
- Improved algorithms can be applied to the full history.
- The same log always yields the same result, which makes tests exact.

Consequences to respect:

- Events record facts ("answered 12 after one hint"), never conclusions ("mastered").
- Content ids are permanent. Retired items stay resolvable.
- Old events are upgraded when read. The stored log is never rewritten.

## Persistence and backup

- An answer is saved before its feedback appears.
- Migrations have a test fixture for every past version.

### Student profiles

Several independent students can share a device, without accounts.

- Each profile has its **own IndexedDB database**: `mentarium-profile-<uuid>`, with stores `events`, `snapshots`, `settings` and `drafts`. Isolation comes from the structure, not from remembering to filter queries.
- A small `mentarium-app` database holds only the profile list (id, name, avatar, last used).
- Mastery, history, schedule, reviews, XP, settings and world are therefore separate per profile.
- One profile is active at a time. With a single profile, the app opens straight to the home screen.
- Profiles separate progress, not access: anyone using the device can open them. The interface says so.
- Deleting a profile requires confirmation and offers an export first.

### Moving between devices

- Export is one versioned JSON file with the complete profile: events, settings and drafts. It is personal data and is not encrypted, so the app warns before sharing it.
- Import validates and previews the file before changing anything.
- An unknown profile id creates a new profile. A known id **merges** events, so progress from both devices is kept.

### Ready for optional sync

Cloud sync is not planned work, but these choices keep it possible without redesign:

- The app depends on a `ProfileStore` interface (append events, read events since a cursor, read and write settings and drafts), never on IndexedDB directly.
- Every event has a globally unique id, a device id and a per-device sequence number.
- Merging is the union of events by id, in a fixed order. It gives the same result however often it is repeated, and import already uses it.
- Settings and drafts carry a modification time, and the newest wins.

Known limit: two devices used offline on the same day can exceed 60 minutes together, until they are merged.

### Updates

- App files and student data are separate. Updating or clearing cached app files never touches a profile.
- Migrations run in one transaction per profile. If one fails, the old data stays intact and the app offers an export.
- An older app version refuses to open newer data instead of damaging it.

## Internationalization

Languages: `pt-BR` and `en-US`.

**Choosing the language**

1. The profile's saved preference, if set.
2. Otherwise, the first supported entry in the browser's language list. Any `pt` maps to `pt-BR`, and any `en` to `en-US`.
3. Otherwise, `en-US`.

The preference lives in each profile's settings, changed by a discreet selector. Switching applies immediately, even mid-session, and keeps the current activity and typed answer.

**Interface text**

- One typed catalog per language. Both must have the same keys and placeholders, or the build fails.
- Plurals, dates and numbers use `Intl`. Sentences are never assembled from fragments.
- Lint rejects literal text in components. The page's `lang` attribute follows the active language.

**Educational text** is stored apart from educational logic, as described in [CONTENT_FORMAT](CONTENT_FORMAT.md#languages).

**Progress is language-independent**

- Events store ids and canonical values. The language is recorded only as context.
- An item is the same item in both languages, so translation never creates new mastery evidence or XP.
- The engine never receives the language, so it cannot change the plan.

**Number entry:** `1,500` means 1.5 in Portuguese and 1500 in English. Input is read using the active language, the interpreted value is shown before submission, and the canonical number is stored.

## Privacy

- Study data never leaves the device unless the student exports it.
- No analytics or third-party requests. Fonts and images are bundled.
- `.gitignore` blocks the export file pattern `mentarium-backup-*.json`.
- Optional AI, if ever added, is off by default, uses the student's own key, and states exactly what is sent.

## Deployment

- Public on GitHub Pages. GitHub Actions runs checks on every push and deploys `main` from Phase 4.
- Installable as a PWA on desktop and mobile. The same build serves both.
- The deployment contains only the app and content, never student data.
- The base path is `/mentarium/`.
- Updates download in the background and apply once every Mentarium window is closed, never during a session.

## Known risks

| Risk | Mitigation |
|---|---|
| The browser deletes local data | Request persistent storage; remind the student to back up |
| Other sites on the same `github.io` address share the storage origin | Use a prefixed database name; a custom domain would isolate it |
| On some systems, an installed app may not share data with the browser | Suggest installing before the first session; export and import move progress |
| Live blur is slow on weak phones | Pre-rendered blur (see [VISUAL_IDENTITY](VISUAL_IDENTITY.md)) |
| Replaying years of events is slow | Snapshots; measured in Phase 9 |
| Studying in English does not train reading exams in Portuguese | Official items and simulations stay in Portuguese; settings explain this |
| Exam rules change | Exams are versioned data, not code |
| Incorrect educational content | Validation pipeline (see [CONTENT_FORMAT](CONTENT_FORMAT.md)) |
