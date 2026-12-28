/** Where each knowledge area lies in the world, and the camera that looks at it. The shader draws from this, and the app gets the same places projected onto the picture. */
import type { Area } from '../../src/knowledge/content.ts'

export const worldView = { width: 1600, height: 900, fov: 2.66, cam: [0, 50, -52], aim: [0, 5.5, 50] } as const
export const worldStages = 6

/** x, z and the main building: 0 dome, 1 tower, 2 raised disc, 3 observatory. Rows are staggered, so that no region hides another. */
export const plots: Record<Area, [x: number, z: number, building: number]> = {
  fisica: [-68, 91, 3], quimica: [-33, 91, 0], biologia: [33, 91, 0], geografia: [68, 91, 2],
  historia: [-52, 58, 1], filosofia: [-21, 58, 3], sociologia: [21, 58, 0], matematica: [52, 58, 1],
  portugues: [-40, 28, 2], literatura: [-16.5, 31, 0], ingles: [16.5, 31, 1], espanhol: [40, 28, 3],
  redacao: [0, 9, 2],
}
const reach = 10.4, tallest = 9

type Vector = [number, number, number]
const minus = (a: readonly number[], b: readonly number[]): Vector => [a[0]! - b[0]!, a[1]! - b[1]!, a[2]! - b[2]!]
const cross = (a: Vector, b: Vector): Vector => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a: Vector, b: Vector) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const unit = (a: Vector): Vector => { const size = Math.hypot(...a); return [a[0] / size, a[1] / size, a[2] / size] }

/** From a point of the world to fractions of the picture, from its top left corner. */
function project(point: Vector): [number, number] {
  const { width, height, fov, cam, aim } = worldView
  const front = unit(minus(aim, cam)), right = unit(cross([0, 1, 0], front)), up = cross(front, right), to = minus(point, cam), depth = dot(to, front)
  return [0.5 + (dot(to, right) * fov / depth) * (height / width) / 2, 0.5 - (dot(to, up) * fov / depth) / 2]
}
/** The ellipse of the picture that belongs to each area. */
export const regions = Object.fromEntries(Object.entries(plots).map(([area, [x, z]]) => {
  const [left] = project([x - reach, 1, z]), [right] = project([x + reach, 1, z]), [, top] = project([x, 1 + tallest, z]), [, bottom] = project([x, 1, z - reach])
  const round = (value: number) => Math.round(value * 10_000) / 10_000
  return [area, { x: round((left + right) / 2), y: round((top + bottom) / 2), width: round(right - left), height: round(bottom - top) }]
}))
