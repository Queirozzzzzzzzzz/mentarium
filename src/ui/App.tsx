import { useLayoutEffect, useState } from 'react'
import { Dialog, Scene } from '../design/index.ts'
import { detectLocale, isLocale } from '../i18n/index.ts'
import type { Preferences, PreferenceStore } from '../persistence/preferences.ts'
import { matchSystemBars } from '../platform/index.ts'
import { HomeScreen, type Place } from './HomeScreen.tsx'
import { LanguageProvider, useLanguage } from './language.tsx'
import { sceneFor } from './scenes.ts'
import { SettingsDialog } from './SettingsDialog.tsx'
import { initialStudy, StudyScreen, type StudyState } from './StudyScreen.tsx'
import { useLayer } from './useLayer.ts'
import { useMediaQuery } from './useMediaQuery.ts'

export function App({ store }: { store: PreferenceStore }) {
  const [preferences, setPreferences] = useState(() => store.read())
  const [study, setStudy] = useState<StudyState | null>(null)
  const { layer, open, close } = useLayer<Place | 'study'>()

  const locale = isLocale(preferences.locale) ? preferences.locale : detectLocale(navigator.languages)
  const systemDark = useMediaQuery('(prefers-color-scheme: dark)')
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  const tall = useMediaQuery('(max-aspect-ratio: 1/1)')
  const dark = preferences.theme === 'auto' ? systemDark : preferences.theme === 'dark'
  const scene = preferences.style === 'aero' ? sceneFor(dark, tall) : null
  const glass = scene && `url("${scene.glass}")`

  // Before the first paint, so the app never flashes in the wrong colors.
  useLayoutEffect(() => {
    const root = document.documentElement
    root.lang = locale
    root.dataset['style'] = preferences.style
    root.dataset['theme'] = dark ? 'dark' : 'light'
    root.dataset['motion'] = preferences.animations && !reducedMotion ? 'on' : 'off'
    root.style.setProperty('--scene-glass', glass)
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', getComputedStyle(root).getPropertyValue('--background').trim())
    matchSystemBars(dark)
  }, [locale, preferences.style, dark, preferences.animations, reducedMotion, glass])

  const update = (next: Preferences) => { setPreferences(next); store.write(next) }

  return (
    <LanguageProvider locale={locale}>
      {scene && <Scene images={scene.images} calm={layer === 'study'} />}
      {layer === 'study'
        ? <StudyScreen state={study ?? initialStudy} onChange={setStudy} onPause={() => close()} onFinish={() => close(() => setStudy(null))} />
        : <HomeScreen started={study !== null} completed={study?.step ?? 0} onStart={() => { setStudy(study ?? initialStudy); open('study') }} onOpen={open} />}
      {layer === 'settings' && <SettingsDialog preferences={preferences} onChange={update} onClose={() => close()} />}
      {layer !== null && layer !== 'study' && layer !== 'settings' && <ComingSoon place={layer} onClose={() => close()} />}
    </LanguageProvider>
  )
}

function ComingSoon({ place, onClose }: { place: Place; onClose: () => void }) {
  const { t } = useLanguage()
  return <Dialog title={t(place)} closeLabel={t('close')} onClose={onClose}><p>{t('comingSoon')}</p></Dialog>
}
