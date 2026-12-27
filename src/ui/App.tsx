import { useEffect, useState } from 'react'
import { Dialog, Scene } from '../aero/index.ts'
import { detectLocale, isLocale } from '../i18n/index.ts'
import type { Preferences, PreferenceStore } from '../persistence/preferences.ts'
import { HomeScreen, type Place } from './HomeScreen.tsx'
import { LanguageProvider, useLanguage } from './language.tsx'
import { sceneFor } from './scenes.ts'
import { SettingsDialog } from './SettingsDialog.tsx'
import { initialStudy, StudyScreen, type StudyState } from './StudyScreen.tsx'
import { useMediaQuery } from './useMediaQuery.ts'

export function App({ store }: { store: PreferenceStore }) {
  const [preferences, setPreferences] = useState(() => store.read())
  const [study, setStudy] = useState<StudyState | null>(null)
  const [studying, setStudying] = useState(false)
  const [open, setOpen] = useState<Place | null>(null)

  const locale = isLocale(preferences.locale) ? preferences.locale : detectLocale(navigator.languages)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const tall = useMediaQuery('(max-aspect-ratio: 1/1)')
  const dark = preferences.theme === 'auto' ? systemDark : preferences.theme === 'dark'
  const scene = sceneFor(dark, tall)

  useEffect(() => {
    const root = document.documentElement
    root.lang = locale
    root.dataset['theme'] = dark ? 'dark' : 'light'
    root.dataset['motion'] = preferences.animations && !reducedMotion ? 'on' : 'off'
    root.style.setProperty('--scene-glass', `url("${scene.glass}")`)
  }, [locale, dark, preferences.animations, reducedMotion, scene.glass])

  const update = (next: Preferences) => { setPreferences(next); store.write(next) }

  return (
    <LanguageProvider locale={locale}>
      <Scene images={scene.images} calm={studying} />
      {studying && study
        ? <StudyScreen state={study} onChange={setStudy} onPause={() => setStudying(false)} onFinish={() => { setStudy(null); setStudying(false) }} />
        : <HomeScreen started={study !== null} completed={study?.step ?? 0} onStart={() => { setStudy(study ?? initialStudy); setStudying(true) }} onOpen={setOpen} />}
      {open === 'settings' && <SettingsDialog preferences={preferences} onChange={update} onClose={() => setOpen(null)} />}
      {open !== null && open !== 'settings' && <ComingSoon place={open} onClose={() => setOpen(null)} />}
    </LanguageProvider>
  )
}

function ComingSoon({ place, onClose }: { place: Place; onClose: () => void }) {
  const { t } = useLanguage()
  return <Dialog title={t(place)} closeLabel={t('close')} onClose={onClose}><p>{t('comingSoon')}</p></Dialog>
}
