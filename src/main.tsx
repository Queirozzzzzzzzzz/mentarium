import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { loadContent, readContentFile } from './app/content.ts'
import { Profiles } from './app/profiles.ts'
import type { StudyEvent } from './core/events.ts'
import { detectLocale } from './i18n/index.ts'
import { createIndexedDbLibrary } from './persistence/indexeddb.ts'
import { createMemoryLibrary } from './persistence/memory.ts'
import { NewerDataError, type ProfileLibrary } from './persistence/store.ts'
import { connectPlatform, holdAlone, privateFiles } from './platform/index.ts'
import { App } from './ui/App.tsx'
import { LanguageProvider, translatorFor } from './ui/language.tsx'
import { Broken } from './ui/Rescue.tsx'
import { leaveStaleLayer } from './ui/useLayer.ts'
import './ui/app.css'

const locale = detectLocale(navigator.languages)
const root = createRoot(document.getElementById('root')!)
const show = (children: ReactNode) => { root.render(<StrictMode>{children}</StrictMode>) }

/** Preferences of versions before student profiles. They are only read, never deleted. */
function earlierPreferences(): unknown {
  try { return JSON.parse(localStorage.getItem('mentarium-preferences') ?? 'null') as unknown } catch { return undefined }
}

async function start(): Promise<void> {
  let library: ProfileLibrary<StudyEvent> = createIndexedDbLibrary('mentarium'), temporary = false
  const reachable = library.list().catch((error: unknown) => {
    if (error instanceof NewerDataError) return
    // Some browsers block storage, for example in private windows. Studying still works.
    console.warn(error)
    library = createMemoryLibrary()
    temporary = true
  })
  const [content, files] = await Promise.all([loadContent(readContentFile), privateFiles(), reachable])
  const profiles = new Profiles({ library, content, files, now: Date.now, utcOffset: (at) => -new Date(at).getTimezoneOffset(), hold: holdAlone, earlier: earlierPreferences() })
  await profiles.start(translatorFor(locale)('firstStudent'))
  show(<App profiles={profiles} temporary={temporary} />)
}

leaveStaleLayer()
connectPlatform()
start().catch((error: unknown) => {
  console.error(error)
  show(<LanguageProvider locale={locale}><main className="gate"><Broken onRetry={() => { location.reload() }} /></main></LanguageProvider>)
})
