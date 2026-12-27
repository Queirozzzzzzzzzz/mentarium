/** Everything that differs between the web app and the Android app. The web build contains no native code. */
const native = import.meta.env.MODE === 'android' ? import('./android.ts') : null

export function connectPlatform(): void {
  void native?.then((android) => android.handleBackButton())
}

/** Keeps the clock and battery icons readable over the app's own light or dark appearance. */
export function matchSystemBars(dark: boolean): void {
  void native?.then((android) => android.setSystemBars(dark))
}
