import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'

/** Something to draw over the landscape, in pixels: `at` is where it is in its own picture, which has a transparent background. */
export interface Patch { image: string; left: number; top: number; wide: number; high: number; at: readonly number[] }

/** A landscape with patches drawn over it, in their order, from far to near. Drawn once, with one piece in memory at a time, so that only the result stays. */
export function Landscape({ image, patches, width, height, label, children }: { image: string; patches: Patch[]; width: number; height: number; label: string; children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null), [drawn, setDrawn] = useState<string>()
  // Drawing again only when something is different, not whenever the screen is.
  const recipe = JSON.stringify([image, patches])
  useEffect(() => {
    let current = true
    const [image, patches] = JSON.parse(recipe) as [string, Patch[]]
    const draw = async () => {
      const context = canvas.current!.getContext('2d')!
      for (const { image: url, left, top, wide, high, at } of [{ image, left: 0, top: 0, wide: width, high: height, at: [0, 0] }, ...patches]) {
        const piece = await createImageBitmap(await (await fetch(url)).blob(), at[0]!, at[1]!, wide, high)
        if (current) context.drawImage(piece, left, top)
        piece.close()
        if (!current) return
      }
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
