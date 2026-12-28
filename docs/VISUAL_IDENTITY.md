# Visual identity

Two visual styles, chosen in settings:

| Style | Character |
|---|---|
| **Modern** (default) | Clean, contemporary, minimalist, comfortable, professional |
| **Frutiger Aero** | An optimistic future, circa 2004–2012, where technology and nature live in harmony |

## How styles work

- Screens and controls exist once. A style changes only colours, materials and decoration, never content, order, wording or behaviour.
- `src/design/base.css` holds the shared structure. Each style is one file in `src/design/styles/`, active through `data-style` on the page.
- Light and dark are independent of the style, so there are four combinations. All must meet the same rules for [accessibility](#accessibility) and [touch](#touch-and-mobile).
- Screens use shared names such as `--surface`, `--primary` and `.pill`. A screen never names a style, and never contains a colour.
- Aero's scenery is not loaded in Modern.

## Modern

- Plain, very light grey-green or near-black background, white or dark surfaces, thin lines, almost no shadow.
- One accent colour, deep teal (`#1F6F6B`, or `#86CFC9` on dark), only for the main action, progress and selection.
- Hierarchy comes from size, weight and space. Text and controls align to the start.
- Motion is limited to short transitions.
- Avoid gradients, glass, illustrations, badges and several cards competing on one screen. It should feel like a quiet page, not a dashboard.

## Frutiger Aero

The rest of this section applies only to this style.

### The test

Shown without its name, a screen should read as "2009 utopian future", not "2020s app with blur". It needs at least four of these: open sky, living green, clear water, glossy depth, curved white architecture, aqua light.

### Scene

- Bright sky with soft clouds, green hills, clear water, and distant rounded white buildings.
- Sunlight from the upper left, on every element of every screen.
- An original 3D landscape, rendered offline by `tools/scene` into static images: day and night, wide and tall, under 1 MB in total. The app ships no 3D engine.
- Each scene has separate sky and land layers, so clouds can drift, plus a tiny blurred copy that serves as the glass background.
- No Microsoft or other copyrighted assets.

### Glass and gloss

What separates Aero from generic glassmorphism:

- A sharp highlight across the upper half of the surface.
- A bright inner edge and a thin darker outer edge.
- Colour picked up from the scene, not plain white transparency.
- Diagonal light streaks, a soft reflection below, and real thickness.

Buttons are glossy and convex: they brighten on hover and press inward. The main button, **Começar estudo**, is the most tactile object on the screen.

Blur is pre-rendered into the background, because live blur is slow on weak devices.

### Colour

Main hues. The exact values live in `src/design/styles/aero.css`:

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

### Motion

- Slow clouds, water shimmer, a few bubbles, slight foliage movement.
- Animate only `transform` and `opacity`. Pause when hidden or while studying.
- On weak devices, the scene drops motion first and image size second. The glass, light and landscape remain.

### Dark

The same world on a clear night: moonlight, stars, soft bioluminescent aqua. Never neon or cyberpunk.

### Avoid

Flat minimalism, purple gradients, neon, floating blobs, and decoration near study text.

## Type

Open Sans, a humanist sans serif that suits both styles, bundled under the SIL Open Font License. Segoe UI and Frutiger are proprietary and not used. Body text is at least 17 px, with lines up to about 70 characters.

## Screens

- **Home:** one central card with the topic, estimated duration, progress and main button. Four small places to go: Histórico, Progresso, Mundo, Configurações. Language and visual style are chosen in settings.
- **Study:** one activity at a time, with nothing competing for attention. In Aero, the same place, softened and still.
- **Summary, history, progress, world:** the same materials as home and study.
- **Kinds of numbers:** every section of Progress carries a label with its own border and colour: measured (solid), estimate (dashed), indicator (dotted) and official (thick). The words alone are enough to tell them apart.
- **World:** a picture in a frame, in both styles, with the name of each area on it. On phones it scrolls sideways and starts in the middle.
- **Mastery states** each have an icon with its own shape, never only a colour.

## Motion and sound

- All motion can be disabled, and reduced-motion preferences are followed automatically.
- Optional nature sounds are off by default, with their own volume control.

## Accessibility

- WCAG 2.2 AA contrast, checked for every style by `tests/unit/contrast.test.ts`. In Aero, measured against the lightest and darkest scenery behind the text.
- Everything works by keyboard, with a visible focus ring.
- Colour is never the only signal.
- Works from 360 px wide, at 200% zoom.
- Layouts fit both languages, with room for text 30% longer. Labels are never part of an image.

## Touch and mobile

- Touch targets are at least 48 px, with space between them. Nothing depends on hover.
- The question stays visible while the on-screen keyboard is open.
- Maths is entered with a small key row above the keyboard: fraction, power, root, minus and decimal separator for the active language. It is our own component, since maths editor libraries are large and replace the system keyboard. The interpreted value is always shown before submission.
- Scenery runs behind system bars, while controls stay clear of them.

## Avoid in both styles

Crowded dashboards, emoji as icons, and anything that competes with the study text.
