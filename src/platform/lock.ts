/**
 * Makes sure that only one window uses something at a time. Resolves to a function that lets go,
 * or to nothing when another window has it. `take` takes it from that window, whose `lost` is then called.
 */
export function holdAlone(name: string, take: boolean, lost: () => void): Promise<(() => void) | undefined> {
  return new Promise((resolve, reject) => {
    let holding = false
    navigator.locks.request(name, take ? { steal: true } : { ifAvailable: true }, (lock) => {
      if (!lock) { resolve(undefined); return undefined }
      return new Promise<void>((release) => { holding = true; resolve(() => { holding = false; release() }) })
    }).catch((error: unknown) => { if (holding) { holding = false; lost() } else reject(error as Error) })
  })
}
