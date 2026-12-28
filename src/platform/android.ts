import { App } from '@capacitor/app'
import { SystemBars, SystemBarsStyle } from '@capacitor/core'
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem'
import { Share } from '@capacitor/share'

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

/** Asking for a folder that is not there would put an error in the log. */
const hasFolder = async (name: string, directory: Directory) => (await Filesystem.readdir({ path: '', directory })).files.some((file) => file.name === name)

/** Closing the share sheet without choosing anything is not an error. */
export async function shareFile(name: string, text: string): Promise<boolean> {
  // Copies shared before are personal data that nothing needs any more.
  if (await hasFolder('shared', Directory.Cache)) await Filesystem.rmdir({ path: 'shared', directory: Directory.Cache, recursive: true })
  const { uri } = await Filesystem.writeFile({ path: `shared/${name}`, data: text, directory: Directory.Cache, encoding: Encoding.UTF8, recursive: true })
  try { await Share.share({ files: [uri] }) } catch (error) {
    if (/cancel/i.test(String(error))) return false
    throw error
  }
  return true
}

const folder = { path: 'backups', directory: Directory.Data } as const
const at = (name: string) => ({ ...folder, path: `backups/${name}` })
/** Deleted only when the app is uninstalled. */
export const privateFiles = {
  async list(): Promise<string[]> {
    return await hasFolder(folder.path, folder.directory) ? (await Filesystem.readdir(folder)).files.map(({ name }) => name) : []
  },
  read: async (name: string) => (await Filesystem.readFile({ ...at(name), encoding: Encoding.UTF8 })).data as string,
  write: async (name: string, text: string) => { await Filesystem.writeFile({ ...at(name), data: text, encoding: Encoding.UTF8, recursive: true }) },
  remove: async (name: string) => { await Filesystem.deleteFile(at(name)) },
}
