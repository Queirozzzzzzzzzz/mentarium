# Gamification

It makes real growth visible. It never affects what is studied, never appears during study, and can be turned off entirely.

Everything is computed from the event log by `src/world`, and every number is in `src/world/config.ts`.

## XP

XP is granted only when a concept reaches a **new highest verified state**, as defined in [ADAPTIVE_ENGINE](ADAPTIVE_ENGINE.md#mastery-states):

| Event, once per concept and level | XP basis |
|---|---|
| Mastered at a level | Concept learning cost × level factor |
| First success in an unfamiliar context | Small bonus |
| Long-term retained | About half of the mastery XP |

Consequences:

- Below a level already mastered nothing is new, so nothing pays.
- Repeating easy questions earns nothing. No daily cap or farming detector is needed.
- Knowledge the student already had counts when first demonstrated, and is labelled "já dominado".
- XP never decreases. Forgetting appears honestly in the progress view, and relearning restores the state without paying twice.
- Study time, clicks and streaks earn nothing.

If an engine update recomputes XP from the log, achievements already granted are kept. For this, each one is written down in the profile when a session ends or the world is opened. The world's stages count as achievements, so they are kept too.

## Levels and achievements

- Levels follow total XP, with names drawn from the growth of the world.
- Achievements mark academic facts, such as "Primeiro problema nível ITA resolvido sem ajuda" or "20 conceitos lembrados após 60 dias".
- Each one records its date and the evidence behind it: the topic and level of the answer that achieved it.
- "Without help" counts only answers that the app checked, given without a hint.

## The world

One coherent landscape, grown by knowledge:

| Stage | Landscape |
|---|---|
| 1 | Open meadow, sky, a young tree |
| 2 | Gardens, a stream, wildflowers |
| 3 | Crystal lake, waterfall, first glass pavilion |
| 4 | Rounded white buildings, parks, clean energy |
| 5 | Aquarium, bridges, organic technology |
| 6 | A complete, harmonious city within nature |

- Overall mastery advances the stage. Each knowledge area grows its own region, so the world reflects the student's actual profile.
- Stages follow the **number** of concept levels mastered, not a share of the content. A share would fall whenever content is added. With the 25 seed concepts, the last stages cannot be reached yet.
- Selecting a region shows what grew there, when, and with which topic.
- The world never decays or withers.
- Its state is computed from the event log. It uses pre-rendered images, like the main scenery. No 3D engine.

The same place is rendered once per stage, by day and by night. For each stage there is a picture of the landscape without regions, and one that holds every region alone on a transparent background: 22 images, 2.4 MB. The app draws the landscape of the overall stage on one canvas, and over it each region at its own stage, from far to near. Any combination works, and only the finished picture stays in memory. `npm run scene -- --world` renders the images and `regions.json`, which says where each region lies. The layout is in `tools/scene/world.ts`.

## Never included

Currencies, loot boxes, leaderboards, lives, streaks, countdowns, guilt messages, or notifications urging the student to return.

## With gamification off

**World and XP**, in Settings, belongs to each student. The world and XP disappear from the interface. History and academic progress remain. Turning it back on restores everything, since it is all computed from the log.
