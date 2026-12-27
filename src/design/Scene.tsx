import type { CSSProperties } from 'react'

export interface SceneImages { sky: string; land: string; ratio: number }

const glints = [[24, 84, 0], [30, 89, 2.1], [19, 80, 3.7], [45, 88, 4.6], [62, 82, 1.2], [38, 76, 5.2]] as const
const bubbles = [[7, 34, 0], [15, 18, 9], [82, 26, 4], [91, 44, 15], [70, 16, 19]] as const

/** Decorative landscape. `calm` is used while studying. */
export function Scene({ images, calm }: { images: SceneImages; calm: boolean }) {
  return (
    <div className={`scene ${calm ? 'scene--calm' : ''}`} aria-hidden="true">
      <div className="scene__stage" style={{ '--ratio': images.ratio } as CSSProperties}>
        <img className="scene__sky" src={images.sky} alt="" />
        <img className="scene__land" src={images.land} alt="" />
        {glints.map(([left, top, delay]) => <i key={left} className="scene__glint" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${delay}s` }} />)}
      </div>
      {bubbles.map(([left, size, delay]) => <i key={left} className="scene__bubble" style={{ left: `${left}%`, width: size, height: size, animationDelay: `${delay}s` }} />)}
      <div className="scene__veil" />
    </div>
  )
}
