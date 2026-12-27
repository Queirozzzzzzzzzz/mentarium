import { useCallback, useEffect, useRef, useState } from 'react'

const layerOf = (state: unknown) => (state as { layer?: unknown } | null)?.layer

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
    window.history.pushState({ layer: next }, '')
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

/** A reload starts at home, so the entry of a layer that was open is left behind. */
export function leaveStaleLayer(): void {
  if (layerOf(window.history.state) !== undefined) window.history.back()
}
