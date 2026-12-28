/** The study content inside the app: its logic at once, and the text of each area when first needed. */
import type { Area, Concept, ContentIndex, Pack, Source } from '../knowledge/content.ts'
import { buildGraph, type Graph } from '../knowledge/graph.ts'

export interface Lesson { concept: Concept; sources: Record<string, Source> }
export interface Content {
  index: ContentIndex
  graph: Graph
  /** The same promise every time, so that a screen can wait for it. */
  lesson(concept: string): Promise<Lesson>
}

export async function loadContent(read: (name: string) => Promise<unknown>): Promise<Content> {
  const index = await read('index') as ContentIndex, graph = buildGraph(index.concepts)
  const packs = new Map<Area, Promise<Pack>>(), lessons = new Map<string, Promise<Lesson>>()
  const pack = (area: Area) => {
    let loading = packs.get(area)
    if (!loading) {
      packs.set(area, loading = read(area) as Promise<Pack>)
      loading.catch(() => { packs.delete(area) })
    }
    return loading
  }
  return {
    index, graph,
    lesson(id) {
      let lesson = lessons.get(id)
      if (!lesson) {
        lessons.set(id, lesson = pack(graph.get(id)!.concept.area).then(({ concepts, sources }) => ({ concept: concepts.find((concept) => concept.id === id)!, sources })))
        lesson.catch(() => { lessons.delete(id) })
      }
      return lesson
    },
  }
}

/** Files of the app itself. In the web app the service worker keeps them all for offline use. */
export async function readContentFile(name: string): Promise<unknown> {
  const response = await fetch(`${import.meta.env.BASE_URL}content/${name}.json`)
  if (!response.ok) throw new Error(`Could not load the content file ${name}`)
  return response.json()
}
