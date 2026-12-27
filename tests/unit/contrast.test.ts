import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'

// Panels are slightly translucent, so contrast is measured over black and white scenery: the worst cases.
const [light = '', dark = ''] = readFileSync(new URL('../../src/aero/tokens.css', import.meta.url), 'utf8').split(":root[data-theme='dark']")
type Color = [number, number, number, number]

function token(name: string, theme: 'light' | 'dark'): Color {
  const find = (css: string) => new RegExp(`--${name}:\\s*([^;]+);`).exec(css)?.[1]
  const value = (theme === 'dark' ? find(dark) : undefined) ?? find(light)
  if (!value) throw new Error(`No token ${name}`)
  if (value.startsWith('#')) return [1, 3, 5].map((i) => parseInt(value.slice(i, i + 2), 16)).concat(1) as Color
  const [r, g, b, a = 1] = [...value.matchAll(/[\d.]+/g)].map(Number)
  return [r!, g!, b!, a]
}
const over = ([r, g, b, a]: Color, base: number): Color => [r, g, b].map((c) => c * a + base * (1 - a)).concat(1) as Color
const luminance = (color: Color) => [0.2126, 0.7152, 0.0722].reduce((sum, weight, i) => { const c = color[i]! / 255; return sum + weight * (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) }, 0)
const contrast = (a: Color, b: Color) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x! + 0.05) / (y! + 0.05) }

describe.each(['light', 'dark'] as const)('%s theme meets WCAG AA', (theme) => {
  test.each(['text', 'text-soft', 'accent-text', 'positive', 'attention'])('%s on paper', (name) => {
    for (const paper of ['paper-top', 'paper-bottom']) for (const base of [0, 255]) expect(contrast(token(name, theme), over(token(paper, theme), base))).toBeGreaterThanOrEqual(4.5)
  })
  test('window titles on glass', () => {
    // The glass shows blurred scenery tinted aqua, never pure black or white.
    const [low, high] = theme === 'light' ? [90, 255] : [0, 130]
    for (const base of [low, high]) expect(contrast(token('text', theme), over(token('title-glow', theme), base))).toBeGreaterThanOrEqual(4.5)
  })
  test('button labels', () => {
    expect(contrast(token('on-leaf', theme), token('leaf-3', theme))).toBeGreaterThanOrEqual(4.5)
    for (const pearl of ['pearl-2', 'pearl-3']) expect(contrast(token('text', theme), token(pearl, theme))).toBeGreaterThanOrEqual(4.5)
  })
  test('focus ring', () => {
    expect(contrast(token('focus', theme), token('well', theme))).toBeGreaterThanOrEqual(3)
  })
})
