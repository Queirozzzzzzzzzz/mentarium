import { useSyncExternalStore } from 'react'

/** Draws a component again whenever something that keeps its own state changed. */
export function useStore(store: { subscribe: (listener: () => void) => () => void; version: number }): void {
  useSyncExternalStore(store.subscribe, () => store.version)
}
