/** What a drawing in a content file may contain. Everything else is refused, so that a drawing can never load or run anything. */
import { figureLine, figureLabel } from '../../src/ui/contentText.ts'

const shapes: Record<string, string[]> = {
  g: [], path: ['d'], line: ['x1', 'y1', 'x2', 'y2'], rect: ['x', 'y', 'width', 'height', 'rx'], circle: ['cx', 'cy', 'r'], ellipse: ['cx', 'cy', 'rx', 'ry'],
  polyline: ['points'], polygon: ['points'], text: ['x', 'y', 'text-anchor'],
}
/** Their looks are in src/ui/app.css, and use the colors of each visual style. */
const classes = ['axis', 'line', 'line-2', 'dash', 'fill', 'fill-2', 'dot', 'solid', 'strong', 'small', 'on-solid']
const anywhere = { class: new RegExp(`^(${classes.join('|')})( (${classes.join('|')}))*$`), transform: /^[a-z0-9(), .-]+$/ }

/** Names of the figures that a text shows. */
export const figureNames = (text: string): string[] => text.split('\n').flatMap((line) => figureLine.exec(line.trim())?.[1] ?? [])

export function figureProblem(svg: string): { problem?: string; labels: string[] } {
  const labels: string[] = [], open: string[] = []
  const problem = (message: string) => ({ problem: message, labels })
  let at = 0
  for (const match of svg.matchAll(/<(\/?)([a-z]+)((?:\s+[a-z0-9-]+="[^"<>&]*")*)\s*(\/?)>/g)) {
    const [whole, closing, name, attributes, empty] = match as unknown as [string, string, string, string, string], between = svg.slice(at, match.index).trim()
    at = match.index + whole.length
    if (between) {
      const label = figureLabel.exec(between)
      if (open.at(-1) !== 'text' || label?.[0] !== between) return problem(`Text must be a label such as {name}, inside <text>: ${between.slice(0, 40)}`)
      labels.push(label[1]!)
    }
    const allowed = Object.hasOwn(shapes, name) ? shapes[name]! : undefined
    if (!allowed) return problem(`<${name}> is not allowed`)
    if (closing) { if (open.pop() !== name) return problem(`</${name}> closes nothing`); continue }
    for (const [, attribute, value] of attributes.matchAll(/([a-z0-9-]+)="([^"]*)"/g)) {
      const general = anywhere[attribute as keyof typeof anywhere] as RegExp | undefined
      if (general ? !general.test(value!) : !allowed.includes(attribute!)) return problem(`${attribute}="${value}" is not allowed in <${name}>`)
    }
    if (!empty) open.push(name)
  }
  if (svg.slice(at).trim() || open.length) return problem(`The drawing does not end well: ${open.join(', ') || svg.slice(at).trim().slice(0, 40)}`)
  return { labels: [...new Set(labels)] }
}
