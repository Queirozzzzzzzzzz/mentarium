import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

type Theme = 'light' | 'dark'
type Color = [number, number, number, number]

function tokensOf(style: string, theme: Theme) {
  const css = readFileSync(new URL(`../../src/design/styles/${style}.css`, import.meta.url), 'utf8')
  const block = (selector: string) => css.split(`${selector} {`)[1]!.split('\n}')[0]!
  const light = block(`:root[data-style='${style}']`), dark = block(`:root[data-style='${style}'][data-theme='dark']`)
  return (name: string): Color => {
    const find = (text: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(text)?.[1]
    const value = (theme === 'dark' ? find(dark) : undefined) ?? find(light)
    if (!value) throw new Error(`No token ${name}`)
    if (value.startsWith('#')) return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).concat(1) as Color
    const [r, g, b, a = 1] = [...value.matchAll(/[\d.]+/g)].map(Number)
    return [r!, g!, b!, a]
  }
}
const over = ([r, g, b, a]: Color, base: number): Color => [r, g, b].map((c) => c * a + base * (1 - a)).concat(1) as Color
const luminance = (color: Color) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => { const c = color[i]! / 255; return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) }, 0)
const contrast = (a: Color, b: Color) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }


describe.each([['modern', 'light'], ['modern', 'dark'], ['aero', 'light'], ['aero', 'dark']] as const)('%s, %s: meets WCAG AA', (style, theme) => {
  const token = tokensOf(style, theme)
  // Aero panels are slightly translucent, so contrast is measured over black and white scenery: the worst cases.
  test.each(['text', 'text-soft', 'accent-text', 'positive', 'attention'])('%s on panels', (name) => {
    for (const surface of ['surface', 'surface-2']) for (const base of [0, 255]) expect(contrast(token(name), over(token(surface), base))).toBeGreaterThanOrEqual(4.5)
  })
  test('primary button', () => expect(contrast(token('on-primary'), token('primary'))).toBeGreaterThanOrEqual(4.5))
  test('symbol keys and notices', () => { for (const base of ['key', 'notice']) expect(contrast(token('text'), token(base))).toBeGreaterThanOrEqual(4.5) })
  test('focus ring', () => expect(contrast(token('focus'), token('field'))).toBeGreaterThanOrEqual(3))
})

describe.each(['light', 'dark'] as const)('modern, %s', (theme) => {
  const token = tokensOf('modern', theme)
  test('text outside panels and on hovered or chosen controls', () => {
    for (const name of ['text', 'text-soft']) for (const base of ['background', 'quiet-hover']) expect(contrast(token(name), token(base))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token('text'), token('selected'))).toBeGreaterThanOrEqual(4.5)
    expect(contrast(token('on-primary'), token('primary-hover'))).toBeGreaterThanOrEqual(4.5)
  })
  test('field borders', () => expect(contrast(token('field-edge'), token('surface'))).toBeGreaterThanOrEqual(3))
})

describe.each(['light', 'dark'] as const)('aero, %s', (theme) => {
  const token = tokensOf('aero', theme)
  test('window titles on glass', () => {
    // The glass shows blurred scenery tinted aqua, never pure black or white.
    const [low, high] = theme === 'light' ? [90, 255] : [0, 130]
    for (const base of [low, high]) expect(contrast(token('text'), over(token('title-glow'), base))).toBeGreaterThanOrEqual(4.5)
  })
  test('plain buttons', () => {
    for (const pearl of ['pearl-2', 'pearl-3']) expect(contrast(token('text'), token(pearl))).toBeGreaterThanOrEqual(4.5)
  })
})
