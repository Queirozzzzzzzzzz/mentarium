import type { SceneImages } from '../design/index.ts'

const files = import.meta.glob<string>('../assets/scene/*.webp', { eager: true, import: 'default', query: '?url' })
const url = (name: string) => files[`../assets/scene/${name}.webp`]!

export function sceneFor(dark: boolean, tall: boolean): { images: SceneImages; glass: string } {
  const name = `${dark ? 'night' : 'day'}-${tall ? 'tall' : 'wide'}`
  return { images: { sky: url(`${name}-sky`), land: url(`${name}-land`), ratio: tall ? 9 / 16 : 16 / 9 }, glass: url(`${name}-glass`) }
}

const world = import.meta.glob<string>('../assets/world/*.webp', { eager: true, import: 'default', query: '?url' })
/** The landscape at one stage, from 1 to 6, without what grows in the regions. */
export const worldPicture = (dark: boolean, stage: number): string => world[`../assets/world/${dark ? 'night' : 'day'}-${stage}.webp`]!
/** Every region alone, at one stage, from 2 to 6. At stage 1 there is nothing to draw. */
export const regionsPicture = (dark: boolean, stage: number): string => world[`../assets/world/${dark ? 'night' : 'day'}-${stage}-regions.webp`]!
