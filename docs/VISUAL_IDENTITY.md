# Visual identity

Frutiger Aero, circa 2004–2012: an optimistic future where technology and nature live in harmony. This is a core requirement, not a theme.

## The test

Shown without its name, a screen should read as "2009 utopian future", not "2020s app with blur". It needs at least four of these: open sky, living green, clear water, glossy depth, curved white architecture, aqua light.

## Scene

- Bright sky with soft clouds, green hills, clear water, and distant rounded white buildings.
- Sunlight from the upper left, on every element of every screen.
- An original 3D landscape, rendered offline by `tools/scene` into static images: day and night, wide and tall, under 1 MB in total. The app ships no 3D engine.
- Each scene has separate sky and land layers, so clouds can drift, plus a tiny blurred copy that serves as the glass background.
- No Microsoft or other copyrighted assets.

## Glass and gloss

What separates Aero from generic glassmorphism:

- A sharp highlight across the upper half of the surface.
- A bright inner edge and a thin darker outer edge.
- Colour picked up from the scene, not plain white transparency.
- Diagonal light streaks, a soft reflection below, and real thickness.

Buttons are glossy and convex: they brighten on hover and press inward. The main button, **Começar estudo**, is the most tactile object on the screen.

Blur is pre-rendered into the background, because live blur is slow on weak devices.

## Colour

Main hues. The exact values live in `src/aero/tokens.css`, and `tests/unit/contrast.test.ts` checks their contrast:

| Role | Value |
|---|---|
| Sky | `#2E9BE6` → `#BFE8FB` |
| Aqua | `#19B5D8` |
| Leaf | `#6CBF2B` |
| Deep green | `#2F7D32` |
| Sunlight | `#FFF6CF` |
| Surface | `#FFFFFF` → `#EAF6FC` |
| Text | `#12324A` |

Saturated colour belongs to the scenery. Study text sits on calm, nearly opaque surfaces.

## Type

Open Sans, a humanist sans serif in the spirit of the era, bundled under the SIL Open Font License. Segoe UI and Frutiger are proprietary and not used. Body text is at least 17 px, with lines up to about 70 characters.

## Screens

- **Home:** one central glass card with the topic, estimated duration, progress and main button. Four small corner icons: Histórico, Progresso, Mundo, Configurações. Language is chosen in settings.
- **Study:** the same place, softened. Lower background contrast, still scenery, one activity.
- **Summary, history, progress, world:** the same materials and light.

## Motion and sound

- Slow clouds, water shimmer, a few bubbles, slight foliage movement.
- Animate only `transform` and `opacity`. Pause when hidden or while studying.
- All motion can be disabled, and reduced-motion preferences are followed automatically.
- Optional nature sounds are off by default, with their own volume control.

## Dark mode

The same world on a clear night: moonlight, stars, soft bioluminescent aqua. Never neon or cyberpunk.

## Accessibility

- WCAG 2.2 AA contrast, measured against the lightest and darkest scenery behind the text.
- Everything works by keyboard, with a visible aqua focus ring.
- Colour is never the only signal.
- Works from 360 px wide, at 200% zoom.
- Layouts fit both languages, with room for text 30% longer. Labels are never part of an image.

## Touch and mobile

- Touch targets are at least 48 px, with space between them. Nothing depends on hover.
- The question stays visible while the on-screen keyboard is open.
- Maths is entered with a small glossy key row above the keyboard: fraction, power, root, minus and decimal separator for the active language. It is our own component, since maths editor libraries are large and replace the system keyboard. The interpreted value is always shown before submission.
- Scenery runs behind system bars, while controls stay clear of them.
- On weak devices, the scene drops motion first and image size second. The glass, light and landscape remain.

## Avoid

SaaS dashboards, flat minimalism, purple gradients, neon, floating blobs, emoji as icons, and decoration near study text.
