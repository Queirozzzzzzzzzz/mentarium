import { useEffect } from 'react'
import type { Student } from '../app/student.ts'

const signs = ['pointerdown', 'keydown', 'input', 'wheel', 'touchmove', 'scroll'] as const

/** Tells the study clock when the student is here, and when the app leaves the screen. */
export function useAttention(student: Student): void {
  useEffect(() => {
    const touch = () => { student.touch() }
    const follow = () => { if (document.visibilityState === 'hidden') student.hide(); else student.show() }
    // On some browsers a closing page only sends `pagehide`.
    const hide = () => { student.hide() }
    const timer = setInterval(() => { student.tick() }, 1000)
    for (const sign of signs) window.addEventListener(sign, touch, { passive: true, capture: true })
    document.addEventListener('visibilitychange', follow)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', follow)
    return () => {
      clearInterval(timer)
      for (const sign of signs) window.removeEventListener(sign, touch, { capture: true })
      document.removeEventListener('visibilitychange', follow)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', follow)
    }
  }, [student])
}
