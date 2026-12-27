import type { SceneImages } from '../design/index.ts'

const files = import.meta.glob<string>('../assets/scene/*.webp', { eager: true, import: 'default', query: '?url' })
const url = (name: string) => files[`../assets/scene/${name}.webp`]!

export function sceneFor(dark: boolean, tall: boolean): { images: SceneImages; glass: string } {
  const name = `${dark ? 'night' : 'day'}-${tall ? 'tall' : 'wide'}`
  return { images: { sky: url(`${name}-sky`), land: url(`${name}-land`), ratio: tall ? 9 / 16 : 16 / 9 }, glass: url(`${name}-glass`) }
}
