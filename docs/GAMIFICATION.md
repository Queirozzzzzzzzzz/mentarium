# Gamification

It makes real growth visible. It never affects what is studied, never appears during study, and can be turned off entirely.

## XP

XP is granted only when a concept reaches a **new highest verified state**, as defined in [ADAPTIVE_ENGINE](ADAPTIVE_ENGINE.md#mastery-states):

| Event, once per concept and level | XP basis |
|---|---|
| Mastered at a level | Concept learning cost × level factor |
| First success in an unfamiliar context | Small bonus |
| Long-term retained | About half of the mastery XP |

Consequences:

- Repeating easy questions earns nothing. No daily cap or farming detector is needed.
- Knowledge the student already had counts when first demonstrated, and is labelled "já dominado".
- XP never decreases. Forgetting appears honestly in the progress view, and relearning restores the state without paying twice.
- Study time, clicks and streaks earn nothing.

If an engine update recomputes XP from the log, achievements already granted are kept.

## Levels and achievements

- Levels follow total XP, with names drawn from the growth of the world.
- Achievements mark academic facts, such as "Primeiro problema nível ITA resolvido sem ajuda" or "20 conceitos lembrados após 60 dias".
- Each one records its date and the evidence behind it.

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
- Selecting an element shows the achievement that created it.
- The world never decays or withers.
- Its state is computed from the event log. It uses pre-rendered images, like the main scenery. No 3D engine.

## Never included

Currencies, loot boxes, leaderboards, lives, streaks, countdowns, guilt messages, or notifications urging the student to return.

## With gamification off

The world and XP disappear from the interface. History and academic progress remain. Turning it back on restores everything, since it is all computed from the log.
