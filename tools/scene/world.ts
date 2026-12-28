/** Where each knowledge area lies in the world, and the camera that looks at it. The shader draws from this, and the app gets the same places projected onto the picture. */
import type { Area } from '../../src/knowledge/content.ts'

export const worldView = { width: 1600, height: 900, fov: 2.66, cam: [0, 50, -52], aim: [0, 5.5, 50] } as const
export const worldStages = 6

/** x, z and the main building: 0 dome, 1 tower, 2 raised disc, 3 observatory. From far to near, which is the order to draw them in. */
export const plots: Record<Area, [x: number, z: number, building: number]> = {
  fisica: [-68, 91, 3], quimica: [-33, 91, 0], biologia: [33, 91, 0], geografia: [68, 91, 2],
  historia: [-52, 58, 1], filosofia: [-21, 58, 3], sociologia: [21, 58, 0], matematica: [52, 58, 1],
  literatura: [-20, 30, 0], ingles: [20, 30, 1], portugues: [-45, 28, 2], espanhol: [45, 28, 3],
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
const round = (value: number) => Math.round(value * 10_000) / 10_000
/** How far the ground around a plot is drawn, and how high its tallest building can reach. */
const ground = 14, roof = 15
const { width: across, height: down } = worldView
let shelf = { left: 0, top: 0, high: 0 }
/**
 * For each area, in fractions of the picture, the part to touch, around its center. In pixels, `left`, `top`, `wide` and `high` are the part to draw,
 * and `at` is where it is in the pictures that hold only regions, which are `sheet` pixels high.
 */
export const regions = Object.fromEntries(Object.entries(plots).map(([area, [x, z]]) => {
  const [west] = project([x - reach, 1, z]), [east] = project([x + reach, 1, z]), [, north] = project([x, 1 + tallest, z]), [, south] = project([x, 1, z - reach])
  const corners = [-ground, ground].flatMap((dx) => [-ground, ground].flatMap((dz) => [0, roof].map((y) => project([x + dx, y, z + dz]))))
  const left = Math.max(0, Math.floor(Math.min(...corners.map(([x]) => x)) * across)), right = Math.min(across, Math.ceil(Math.max(...corners.map(([x]) => x)) * across))
  const top = Math.max(0, Math.floor(Math.min(...corners.map(([, y]) => y)) * down)), bottom = Math.min(down, Math.ceil(Math.max(...corners.map(([, y]) => y)) * down))
  const wide = right - left, high = bottom - top
  if (shelf.left + wide > across) shelf = { left: 0, top: shelf.top + shelf.high, high: 0 }
  const at = [shelf.left, shelf.top] as const
  shelf = { left: shelf.left + wide, top: shelf.top, high: Math.max(shelf.high, high) }
  return [area, { x: round((west + east) / 2), y: round((north + south) / 2), width: round(east - west), height: round(south - north), left, top, wide, high, at }]
}))
export const sheet = shelf.top + shelf.high
