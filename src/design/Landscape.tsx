import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** A part of the picture, in fractions of its size, that is taken from another picture. */
export interface Patch { image: string; x: number; y: number; width: number; height: number }
const loaded = async (url: string) => { const image = new Image(); image.src = url; await image.decode(); return image }

/** One picture made of parts of several pictures of the same place. Drawn once, so that only the result stays in memory. */
export function Landscape({ image, patches, width, height, label, children }: { image: string; patches: Patch[]; width: number; height: number; label: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [drawn, setDrawn] = useState<string>()
  // Drawing again only when something is different, not whenever the screen is.
  const recipe = JSON.stringify([image, patches])
  useEffect(() => {
    let current = true
    const [image, patches] = JSON.parse(recipe) as [string, Patch[]]
    const draw = async () => {
      const pictures = new Map(await Promise.all([...new Set([image, ...patches.map((patch) => patch.image)])].map(async (url) => [url, await loaded(url)] as const)))
      const context = canvas.current?.getContext('2d')
      if (!current || !context) return
      context.drawImage(pictures.get(image)!, 0, 0, width, height)
      for (const patch of patches) if (patch.image !== image) context.drawImage(cut(pictures.get(patch.image)!, patch, width, height), 0, 0)
      setDrawn(recipe)
    }
    draw().catch((error: unknown) => { console.warn(error) })
    return () => { current = false }
  }, [recipe, width, height])
  // Where the picture is wider than the screen, it starts in the middle.
  useLayoutEffect(() => { const box = frame.current!; box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2 }, [])
  return (
    <div ref={frame} className="landscape">
      <div className="landscape__stage">
        <canvas ref={canvas} width={width} height={height} role="img" aria-label={label} data-drawn={drawn === recipe} />
        {children}
      </div>
    </div>
  )
}

/** The patch alone, with soft edges. */
function cut(image: HTMLImageElement, { x, y, width: w, height: h }: Patch, width: number, height: number): HTMLCanvasElement {
  const piece = Object.assign(document.createElement('canvas'), { width, height }), context = piece.getContext('2d')!
  context.translate(x * width, y * height)
  context.scale(w * width / 2, h * height / 2)
  const edge = context.createRadialGradient(0, 0, 0, 0, 0, 1.42)
  edge.addColorStop(0.78, '#000')
  edge.addColorStop(1, 'transparent')
  context.fillStyle = edge
  context.fillRect(-1.42, -1.42, 2.84, 2.84)
  context.setTransform(1, 0, 0, 1, 0, 0)
  context.globalCompositeOperation = 'source-in'
  context.drawImage(image, 0, 0, width, height)
  return piece
}
