import { useCallback, useEffect, useRef, useState } from 'react'

const layerOf = (state: unknown) => (state as { layer?: unknown } | null)?.layer
/** How many layers are open, one above the other. */
const depthOf = (state: unknown) => (layerOf(state) === undefined ? 0 : (state as { depth?: number }).depth ?? 1)

/**
 * What is open above the home screen. Each layer is a browser history entry, so the
 * back button or gesture closes it, the same way on the web and on Android.
 */
export function useLayer<Layer extends string>() {
  const [layer, setLayer] = useState<Layer | null>(null)
  const closing = useRef<(() => void) | null>(null)

  useEffect(() => {
    const follow = (event: PopStateEvent) => {
      closing.current?.()
      closing.current = null
      setLayer((layerOf(event.state) as Layer | undefined) ?? null)
    }
    window.addEventListener('popstate', follow)
    return () => window.removeEventListener('popstate', follow)
  }, [])

  const open = useCallback((next: Layer) => {
    window.history.pushState({ layer: next, depth: depthOf(window.history.state) + 1 }, '')
    setLayer(next)
  }, [])

  /** `then` runs together with the change of screen. Repeated calls are ignored. */
  const close = useCallback((then: () => void = () => {}) => {
    if (closing.current || layerOf(window.history.state) === undefined) return
    closing.current = then
    window.history.back()
  }, [])

  return { layer, open, close }
}

/** A reload starts at home, so the entries of the layers that were open are left behind. */
export function leaveStaleLayer(): void {
  const depth = depthOf(window.history.state)
  if (depth > 0) window.history.go(-depth)
}
