import { App } from '@capacitor/app'
import { SystemBars, SystemBarsStyle } from '@capacitor/core'

export function handleBackButton(): void {
  void App.addListener('backButton', () => {
    // Each open layer is a history entry with a state. The WebView's own `canGoBack` can be late right after one closes.
    if (window.history.state !== null) window.history.back()
    else void App.minimizeApp()
  })
}

/** Older WebViews cannot draw behind the bars. Capacitor then fills them with the phone's own light or dark color. */
const drawsBehindBars = Number(/Chrome\/(\d+)/.exec(navigator.userAgent)?.[1]) >= 140

export function setSystemBars(dark: boolean): void {
  void SystemBars.setStyle({ style: !drawsBehindBars ? SystemBarsStyle.Default : dark ? SystemBarsStyle.Dark : SystemBarsStyle.Light })
}
