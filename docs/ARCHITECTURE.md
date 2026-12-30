# Architecture

One TypeScript codebase for web, desktop, Android and, later, iOS. No backend.

## Stack

| Concern | Choice | Reason |
|---|---|---|
| App | React 19, Vite 8, `vite-plugin-pwa` | Static hosting, offline support |
| Language | TypeScript 6.0.x | On 2026-12-27, `typescript-eslint` required `<6.1`, which rules out TypeScript 7 |
| Storage | IndexedDB through `idb` (about 1 kB) | Few stores and simple queries, so Dexie is unnecessary |
| Spaced repetition | `ts-fsrs`, behind `src/engine/memory.ts` | Maintained, MIT, replaceable. Only its FSRS-6 formulas are used, about 5 kB |
| Maths | KaTeX | KaTeX (77 kB compressed) loads apart from the app, and only its WOFF2 fonts ship |
| Content | YAML compiled to JSON, validated with Zod | In JSON, an unescaped `\frac` silently becomes a form feed |
| Android | Capacitor 9 around the same web build, with its App, Filesystem and Share plugins | See [Platforms](#platforms). Filesystem writes the automatic backups, and Share hands over a saved copy |
| Languages | Small typed `src/i18n` module and the browser's `Intl` | Two languages need no library; missing messages become type errors |
| Tests | Vitest, Playwright, axe | Unit, property, end-to-end, accessibility. Random histories come from our own seeded generator, so no property-testing library is needed |

Versions are pinned exactly. YAML and Zod are used only while building, so they add nothing to the app. There is no state library or router: the app has few screens, and React's built-ins are enough.

## Modules

```
content/          curriculum, exam blueprints, sources (data only)
tools/            content compiler, validators, student simulator
src/core          events, clock, seeded random numbers, exact maths
src/engine        mastery, diagnosis, retention, scheduler
src/knowledge     knowledge graph, content loading
src/exercises     templates, answer checking
src/exams         blueprints, assessments, simulations
src/study         one session: the log, the active time, what is on the screen
src/app           one open profile, the list of profiles, copies and backups
src/persistence   storage, migrations, backup files
src/platform      adapters for files, lifecycle and storage durability
src/progress      history and metrics
src/world         XP, achievements, world state
src/i18n          message catalogs, language detection, formatting
src/design        shared controls and the two visual styles
android/          native Android project around the web build
src/ui            Mentarium's screens and message catalogs
```

Folders appear when first needed. Dependency rules, enforced by `eslint.config.js` and tested in `tests/unit/boundaries.test.ts`:

- `core` imports nothing from other modules.
- `engine`, `knowledge`, `exercises`, `exams`, `study`, `progress` and `world` are pure. They never import React, the DOM, `persistence` or `platform`.
- `app` joins `study` and `persistence`. It knows no screens or languages, and receives what it needs from `platform`.
- Only `platform` may import `@capacitor/*`. Everything else uses its interfaces.
- `design`, `i18n` and `platform` import nothing from the project, and `persistence` never imports the interface.
- Only `ui` and `design` import React.
- Only `ui` imports `i18n`. Other modules return ids and values, never display text.
- `engine` may not use functions that browsers round differently, such as `Math.exp`: see [ADAPTIVE_ENGINE](ADAPTIVE_ENGINE.md#the-same-plan-everywhere).
- `world` reads engine results. The engine never reads `world`, so gamification can be switched off safely.

## Platforms

| Platform | Delivery | Status |
|---|---|---|
| Web, Windows, macOS, Linux | PWA on GitHub Pages | Published from Phase 4 |
| Android 10 or newer | Capacitor app, eventually on Google Play. The PWA also works | Built from Phase 1, published in Phase 10 |
| iOS | PWA first. A Capacitor app is possible later | Kept possible, not planned |

### Why Capacitor

Mentarium is mostly text, forms and still images. It needs little from the device, and must behave identically everywhere.

| Option | Shared code | Assessment |
|---|---|---|
| **Capacitor** (chosen) | Nearly all | Reuses the finished interface, tests and accessibility work. MIT. Also covers iOS |
| PWA only | All | Simplest, and kept. But Play still needs a wrapper, and storage and backups depend on the browser |
| PWA wrapped for Play (Trusted Web Activity) | All | Small, but depends on the hosted site and an installed browser. Its data lives in that browser |
| Tauri 2 | Nearly all | Adds Rust and native binaries per processor type. Its strength is desktop, which the PWA already serves |
| React Native | Logic only | The Aero interface, KaTeX and SVG would be rewritten and maintained twice |
| Native Kotlin | None | Best possible performance, at the price of a second app and engine |

Capacitor's cost is that the interface runs in Android's WebView, so speed depends on the device. Reconsider only if the [performance targets](#performance-targets) are missed after optimization.

### One codebase, two builds

| | Web | Android |
|---|---|---|
| Base path | `/mentarium/` | `/` |
| Offline files | Service worker | Bundled in the app. No service worker |
| Updates | When all windows close | Through the store |

- Android's web address stays at Capacitor's default, `https://localhost`, **permanently**. Browser storage belongs to an address, so changing it would strand every student's data.
- `npm run build:android` builds the app and copies it into `android/`, which is committed without keys or build output. GitHub Actions turns it into an APK.
- The app's version number comes from `package.json`.
- The oldest supported browser engine is Chrome 111, or Safari 16.4. On Android, an older WebView shows `public/unsupported.html`, which explains in both languages how to update it. `vite.config.ts` and `capacitor.config.ts` must agree on this version.

### Platform adapters

`src/platform` holds small interfaces, each with a web version and a native one. An adapter is added only when a feature needs it.

| Adapter | Web | Android |
|---|---|---|
| Saved copies | Download and file picker | System share sheet and file picker |
| Private files | None | A folder of the app, for automatic backups |
| One window at a time | Web Locks | The same |
| Lifecycle | Page visibility events | The same, plus the back button |
| System bars | Not needed | Clock and battery icons follow the app's light or dark appearance |
| Storage durability | Request persistent storage when study starts | The same, plus an automatic backup file |

No adapter is needed for language, visual style, theme, reduced motion or number entry: web standards cover them. Mentarium should need **no runtime permission**. Future reminders or sounds would each need their own decision.

### Android behaviour

- **Being closed by the system is normal.** Drafts are saved shortly after typing stops and again on pause, and reopening returns to the same activity.
- The study clock stops as soon as the app leaves the screen.
- Back closes a dialog, then pauses the session, then leaves the app. It never discards an answer. Each open screen is a browser history entry (`src/ui/useLayer.ts`), so the web app behaves the same way.
- Content respects system bars, camera cutouts and the on-screen keyboard.
- The web app and Android app store data separately. Export and import move progress between them.

### Android permissions

| Permission | Status |
|---|---|
| `INTERNET` | Capacitor's default, **removed**. All files are inside the app, so it cannot reach the network at all |
| `io.github.queirozzzzzzzzzz.mentarium.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` | Added by AndroidX and private to the app. It stops other apps from sending it internal messages, and is never shown to the user |

CI fails if any other permission appears. The file-sharing component can hand over only the folder where a copy is placed before it is shared.

### Content packaging

- All content ships inside the app: no download server and no first-run wait.
- The compiler produces one pack per area, loaded when needed, which keeps memory low. `content/index.json` holds what the engine needs about every published concept, plus titles, and is loaded at startup.
- Measured on the 25 seed concepts: 0.26 MB, or about 10 kB per concept in both languages. At the [planned 600 concepts](CURRICULUM.md), that is about 6 MB, or 2 MB compressed. Even with three times as many items per concept it stays far below the size target. Images are not included.

### Performance targets

Provisional, on a device with Android 10 and 4 GB of RAM. Revised after the first measurements.

| Measure | Target |
|---|---|
| Initial download | Under 50 MB |
| Memory during study | Under 200 MB, including the WebView's processes |
| Cold start to a usable home screen | Under 3 seconds |
| Response to a tap | Under 100 ms |
| Choosing the next activity | Under 100 ms |

Measured after Phase 6, on 2026-12-27, by CI on emulators:

| Measure | Android 14, WebView 113 | Android 17, WebView 145 | Note |
|---|---|---|---|
| Memory in Modern | 87 + 57 = 144 MB | 116 + 90 = 206 MB | The app's process plus the page's |
| Memory in Aero | 86 + 57 = 143 MB | 117 + 101 = 218 MB | |
| Memory in the world | 86 + 63 = 149 MB | 117 + 109 = 226 MB | |
| Cold start | 1.5 s | 1.2 s | Until the first frame, not until the home screen is usable |

**The memory target is met on Android 14 but not on Android 17.** There, about 70 MB of the page's memory is files mapped by the WebView, mostly its own code. The world adds only 8 MB to Aero. Emulators draw without a graphics chip and report no graphics memory, so a phone may use more. Everything needed offline takes 4.8 MB, of which the world is 2.4 MB. The debug APK has 15.6 MB. It is not shrunk, so a release build should be smaller.

Choosing the next activity, on 2026-12-27, with one simulated year of study (10,820 events, 2.4 MB, 300 concepts):

| Where | Median | Worst |
|---|---|---|
| Computer (Node) | 0.6 ms | 1.3 ms |
| Computer (Chromium, slowed six times) | 4 ms | 33 ms |
| Android 14 emulator, WebView 113 | 1.5 ms | 3.4 ms |
| Android 17 emulator, WebView 145 | 0.3 ms | 1.3 ms |

The Android figures come from emulators on a server, so they only reveal large changes. **Nothing has been measured on a real phone.**

## Google Play

Checked against official pages on 2026-12-27. **Recheck everything here at the start of Phase 10.**

| Topic | Requirement | Plan |
|---|---|---|
| Format | Signed Android App Bundle (AAB) | Built by GitHub Actions |
| Application id | Permanent after publication | `io.github.queirozzzzzzzzzz.mentarium`, approved by the owner on 2026-12-27 |
| Signing | Google holds the app key, the developer an upload key | Upload key kept outside the repository, with an offline copy. CI uses an encrypted secret |
| Target API | [36 today](https://developer.android.com/google/play/requirements/target-sdk), and [37 from August 2027](https://developer.android.com/blog/posts/google-play-adaptive-quality-standards) | Capacitor 9 already targets 37 |
| Large screens | From API 37, apps cannot opt out of rotation and resizing | Layouts already adapt. Tested on tablets |
| 16 KB memory pages | [Applies to native libraries](https://developer.android.com/guide/practices/page-sizes) | Avoid plugins with native libraries, and verify in CI |
| Data Safety | [Form required even when nothing is collected](https://support.google.com/googleplay/android-developer/answer/10787469). On-device data need not be declared | Declare no collection or sharing |
| Privacy policy | Required | One bilingual page on GitHub Pages |
| Permissions | Each must be justified | None requested. See [Android permissions](#android-permissions) |
| Audience and rating | Questionnaires. The [Families policy](https://support.google.com/googleplay/android-developer/answer/9893335) applies if children are a target audience | Target teenagers and adults, not children under 13 |
| Account | [US$25 once](https://support.google.com/googleplay/android-developer/answer/6112435), identity check, age 18 or over | Created by the owner |
| Testing | New personal accounts need [12 testers for 14 days in a row](https://support.google.com/googleplay/android-developer/answer/14151465) before publication | Recruit testers during Phase 9 |

**Installing outside Google Play.** Since September 30, 2026, Brazil is among the countries where certified Android devices [block apps from unregistered developers](https://developer.android.com/developer-verification), apart from an advanced option. A [free limited account](https://developer.android.com/developer-verification/guides/limited-distribution) allows up to 50 authorized devices. Offering an APK on GitHub is therefore not a simple alternative to Play. Until publication, testers can use the PWA. Installing from a computer with ADB [needs no verification](https://developer.android.com/developer-verification/guides/faq), so that is how [test builds](TESTING.md#installing-a-test-build) are installed.

**Brazilian law.** The *ECA Digital* (Law 15.211/2025), in force since March 2026, protects minors in digital services. Collecting no data and having no ads, chat or purchases reduces exposure, but its duties for an educational app still need checking.

**Content license.** CC BY-SA forbids adding technical restrictions to the content, so Play's optional anti-copy protections stay off.

### Costs

| Item | Cost |
|---|---|
| Development tools, GitHub Pages, and CI for a public repository | Free |
| Google Play account | US$25, once |
| iOS, if ever pursued | A Mac or cloud Mac, plus Apple's paid yearly membership |
| Custom domain | Optional |

## Reusable parts

Two future apps, Linguarium (languages) and Cantarium (singing), may reuse parts of this one. For now that means only keeping them free of academic logic. The apps and repositories stay independent. Copy first, and extract a shared library only when two apps maintain the same code and real changes had to be made twice.

| Part | Depends on | Specific to Mentarium |
|---|---|---|
| `src/design` | React, Open Sans font set by the app | Nothing. Text and scenery images are passed in |
| `src/i18n` | Browser `Intl` | The supported languages, in `locale.ts` and `number.ts` |
| `src/persistence/preferences.ts` | A `Storage`-like object | Nothing. The storage key is passed in |
| `tools/scene` | Playwright, Chrome with Vulkan | The landscape itself. Output is plain images |
| `src/platform` | Capacitor | Nothing |
| `android/` and `tools/android-check.ts` | Capacitor, Android SDK in CI | Application id, name, icons, and the steps the check performs |
| PWA setup in `vite.config.ts` | `vite-plugin-pwa` | Name, base path, colours |

Planned parts with the same potential:

| Part | Linguarium | Cantarium |
|---|---|---|
| Event log and profiles (`src/persistence` is generic; `src/app/profiles.ts` nearly so) | Yes | Yes |
| `src/platform` | Yes | Yes, plus microphone access and low-delay audio, which may need native code |
| Review scheduling (FSRS wrapper) | Yes, and closer to its original use | Partly: a motor skill is not a remembered fact |
| Mastery estimate and next-activity scoring | Yes, with other concepts and weights | The structure, not the evidence model |
| Content compiler and translation checks | Yes | Yes |
| XP rules and world | Yes | Yes |

In `src/ui`, `StudyScreen` is the frame of an activity and `answers.tsx` holds the ways of answering. `PlaceScreen` is the frame of Topics, a lesson, History, Progress and World. Their numbers come from `src/progress` and `src/world`, never from the screen.

## Complete lessons

The parts of a lesson are in [CONTENT_FORMAT](CONTENT_FORMAT.md#complete-lessons-format-11), and when the engine uses them in [ADAPTIVE_ENGINE](ADAPTIVE_ENGINE.md#teach-practise-review-or-skip).

**Topics** lists every topic by subject, with a search field, and opens any lesson at any time: before, between or after sessions, and whatever the plan says. **The lesson of a topic** (`LessonScreen`) shows everything a concept holds: goals, theory, worked examples, common mistakes, the alternative explanation, search words, sources and how the content was checked. It also opens from a topic in Progress. Both use the same content packs as the session, so they work offline.

- A lesson never shows questions, so it spoils none. The steps of an example appear one at a time, so the student can try first.
- The daily session stays one button, and the engine decides. Topics is a second door to the same lessons, not a second plan.

### What counts as study time

| Time spent on | Counts toward the 60 minutes | Stored as |
|---|---|---|
| A question, and its solution. Also the time before "I don't know yet" | **Yes** | `activeMs` of the answer and of what follows |
| A lesson that the engine assigns, including the one that "I don't know yet" opens | **Yes** | `activeMs` of `explanation_viewed` |
| A lesson that the student opens, from Topics or Progress | **No** | `readMs` of `lesson_read` |
| A search, a video or another app | No | Nothing. The clock stops while the app is hidden |

- Leaving a session to open a lesson pauses the session. The two clocks never run together.
- The clock for chosen lessons follows the same rules: it stops when the app is hidden, and after 3 minutes without interaction. A visit under 10 seconds is not stored. A visit across a pause may be stored in parts.
- `readMs` has its own name on purpose: everything that adds up `activeMs`, including the daily limit, cannot count it by accident.
- Chosen lessons remain open after the 60 minutes. History shows their time on a line of its own. They earn no XP, and prove nothing to the engine.

### Outside links

Search words open YouTube or Google, and "Report an error" opens a GitHub issue filled in with the concept, question and version, which the student reads before sending. All are ordinary links (`src/ui/links.tsx`, `src/ui/outside.ts`).

- Nothing is requested until the student taps. Only the words shown are sent: no student data and no address of origin.
- Capacitor hands the link to another app, so the Android app needs no internet permission. CI taps one on the emulators.

### Figures

Drawings are SVG inside the concept file. The build accepts only a short list of shapes and named looks, and refuses everything else (`tools/content/figure.ts`), so a drawing cannot load or run anything. Colours come from the visual style, and labels from the text of each language.

**Considered and left out**

| Idea | Why not |
|---|---|
| Embedded videos or a search inside the app | Needs internet and third-party code, and would track students |
| Links to chosen videos | They disappear, and each would need review in two languages |
| Separate courses or a fixed order of lessons | Duplicates the engine and teaches what is already known |
| A new kind of exercise for guided practice | `multistep` already does it. It needs content, not code |
| Explanations written by AI while studying | Needs internet, and nobody would have checked them |

## Event log

The source of truth is an append-only list of events: `session_started`, `activity_presented`, `answer_submitted`, `hint_used`, `explanation_viewed`, `lesson_read`, `session_paused`, `session_completed`, `settings_changed`.

Each event has an id, a timestamp and a schema version, and each session records the content and engine versions. Mastery, reviews, history, XP and world are computed from the log, with a cached snapshot for fast startup.

Benefits:

- Reload recovery: replay up to the last saved event.
- Improved algorithms can be applied to the full history.
- The same log always yields the same result, which makes tests exact.

Consequences to respect:

- Events record facts ("answered 12 after one hint"), never conclusions ("mastered").
- Content ids are permanent. Retired items stay resolvable.
- Old events are upgraded when read. The stored log is never rewritten.
- `lesson_read`, and an answer without a value ("I don't know yet"), have schema version 2. An older app that opens such a copy asks to be updated, instead of calling it damaged. All other events stay at version 1.
- Reading order is fixed: by the start of each session, then by device. Sessions of two devices never mix, so an answer always follows its question.

## Persistence and backup

- Every event is saved before the screen changes. If saving fails, the student stays where they were and is told.
- Drafts are saved 0.4 seconds after typing stops, and when the app leaves the screen.
- **IndexedDB is used on every platform.** SQLite is not adopted: it would add a second storage implementation, a native library and a migration, to serve a log that is only appended to and read in order.
- Reconsider SQLite only if tests show data loss that backups cannot cover, or if startup misses its target after snapshots. The `ProfileStore` interface keeps that change contained.
- Capacitor [documents](https://capacitorjs.com/docs/guides/storage) that Android can mark IndexedDB as persistent, while iOS may delete it. The automatic backup below covers both, and iOS needs this decision reviewed first.
- Migrations have a test fixture for every past version.

### Student profiles

Several independent students can share a device, without accounts.

- Each profile has its **own IndexedDB database**: `mentarium-profile-<uuid>`, with stores `events`, `snapshots`, `settings` and `drafts`. Isolation comes from the structure, not from remembering to filter queries.
- A small `mentarium-app` database holds only the profile list: id, name, device id, last use and number of events.
- The first profile is created without asking. The app asks who is studying only when there are several.
- One window at a time can use a profile. Another one can take it over.
- Mastery, history, schedule, reviews, XP, settings and world are therefore separate per profile.
- One profile is active at a time.
- Profiles separate progress, not access: anyone using the device can open them. The interface says so.
- Deleting a profile requires confirmation and offers an export first.

### Moving between devices

- Export is one versioned JSON file with the complete profile: events, settings and drafts. It is personal data and is not encrypted, so the app warns before sharing it.
- Import validates and previews the file before changing anything.
- An unknown profile id creates a new profile. A known id **merges** events, so progress from both devices is kept.

### Automatic local backup

- In the native app, each completed session writes the same export file to the app's private folder, keeping the last three.
- If a profile's database is empty although it had events, or the whole list is gone, the newest readable backup is restored at once, and the student is told. Restoring only adds, so there is nothing to ask.
- If a database exists but cannot be read, the app asks before replacing it with a backup.
- On the web there is no such folder. A loss is said openly, and copies saved by the student are the only protection.
- Uninstalling removes these files, so the app still reminds the student to export a copy.
- Android's cloud backup is turned off, because it would send study data to Google. Direct transfer to a new phone stays allowed if tests show it restores correctly.

### Ready for optional sync

Cloud sync is not planned work, but these choices keep it possible without redesign:

- The app depends on the `ProfileStore` interface (read everything, merge, snapshot), never on IndexedDB directly.
- Every event id joins a device id and a sequence number. Each copy of a profile gets its own device id, so two copies never give one id to different events.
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
- No analytics or third-party requests. Fonts and images are bundled. [Search links](#outside-links) open only when the student chooses one.
- `.gitignore` blocks the export file pattern `mentarium-backup-*.json`.
- Optional AI, if ever added, is off by default, uses the student's own key, and states exactly what is sent.

## Deployment

- Public on GitHub Pages. GitHub Actions runs checks on every push. When they pass on `main`, it publishes the files that were tested.
- Installable as a PWA on desktop and mobile. The same build serves both.
- The deployment contains only the app and content, never student data.
- Android builds run in GitHub Actions, so no Android tools are needed on the development computer. See [Platforms](#platforms).
- Updates download in the background and apply once every Mentarium window is closed, never during a session.

## Known risks

| Risk | Mitigation |
|---|---|
| The browser deletes local data | Request persistent storage; remind the student to back up |
| Other sites on the same `github.io` address share the storage origin | Use a prefixed database name; a custom domain would isolate it |
| On some systems, an installed app may not share data with the browser | Suggest installing before the first session; export and import move progress |
| WebView speed and memory on cheap phones are unknown | Measure on a real phone; pause scenery while studying; smaller images if needed |
| Android WebView versions vary | Minimum version enforced; tested on the oldest and newest supported Android |
| The upload key is lost or leaked | Offline copy, encrypted CI secret, and Google's key reset process |
| Yearly Android target updates | One maintenance update a year, following Capacitor releases |
| Play policies or review delay publication | The PWA never depends on Play |
| Live blur is slow on weak phones | Pre-rendered blur (see [VISUAL_IDENTITY](VISUAL_IDENTITY.md)) |
| Replaying years of events is slow | One year takes about 0.1 s on a computer, and 1.7 s in a browser slowed six times. A saved snapshot avoids it at startup; three years measured in Phase 9 |
| Studying in English does not train reading exams in Portuguese | Official items and simulations stay in Portuguese; settings explain this |
| Exam rules change | Exams are versioned data, not code |
| Incorrect educational content | Validation pipeline (see [CONTENT_FORMAT](CONTENT_FORMAT.md)) |
