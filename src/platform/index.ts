/** Everything that differs between the web app and the Android app. The web build contains no native code. */
import { holdAlone as hold } from './lock.ts'

const native = import.meta.env.MODE === 'android' ? import('./android.ts') : null

/** See `lock.ts`. The Android app has one window. When the system replaces its page, the old one can live a moment longer, and must not keep the student out. */
export const holdAlone: typeof hold = (name, take, lost) => hold(name, take || native !== null, lost)

export function connectPlatform(): void {
  void native?.then((android) => { android.handleBackButton() })
}

/** Keeps the clock and battery icons readable over the app's own light or dark appearance. */
export function matchSystemBars(dark: boolean): void {
  void native?.then((android) => { android.setSystemBars(dark) })
}

/** Asks the system not to delete the app's data when space runs low. */
export function keepStorage(): void {
  void navigator.storage?.persist?.().catch(() => {})
}

/** Gives the student a file: a download on the web, the share sheet on Android. Resolves to whether they took it, as far as that is known. */
export async function saveFile(name: string, text: string): Promise<boolean> {
  if (native) return (await native).shareFile(name, text)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' })), link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => { URL.revokeObjectURL(url) }, 60_000)
  return true
}

/** A folder that only this app can see. Browsers have none that is safer than their database. */
export const privateFiles = async () => (native ? (await native).privateFiles : undefined)
