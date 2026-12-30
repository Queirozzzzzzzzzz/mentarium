import { useEffect, useLayoutEffect, useState } from 'react'
import type { Profiles } from '../app/profiles.ts'
import type { Student } from '../app/student.ts'
import { Button, Scene } from '../design/index.ts'
import { detectLocale, formatDate, isLocale } from '../i18n/index.ts'
import { defaultPreferences, type Preferences } from '../persistence/preferences.ts'
import { keepStorage, matchSystemBars } from '../platform/index.ts'
import { HistoryScreen } from './HistoryScreen.tsx'
import { HomeScreen, type Place } from './HomeScreen.tsx'
import { LessonScreen } from './LessonScreen.tsx'
import { LanguageProvider, useLanguage } from './language.tsx'
import { ProfilesScreen } from './ProfilesScreen.tsx'
import { ProgressScreen } from './ProgressScreen.tsx'
import { Rescue } from './Rescue.tsx'
import { sceneFor } from './scenes.ts'
import { SettingsDialog } from './SettingsDialog.tsx'
import { StudyScreen } from './StudyScreen.tsx'
import { SummaryScreen } from './SummaryScreen.tsx'
import { TopicsScreen } from './TopicsScreen.tsx'
import { useLayer } from './useLayer.ts'
import { useMediaQuery } from './useMediaQuery.ts'
import { useStore } from './useStore.ts'
import { WorldScreen } from './WorldScreen.tsx'

const nobody = { subscribe: () => () => {}, version: 0 }

/** `temporary` means that the browser lets nothing be saved. */
export function App({ profiles, temporary }: { profiles: Profiles; temporary: boolean }) {
  useStore(profiles)
  const { screen } = profiles, student = screen.at === 'home' ? screen.student : undefined
  useStore(student ?? nobody)
  const preferences = student?.preferences ?? defaultPreferences
  const { layer, open, close } = useLayer<Place | 'study' | `lesson:${string}`>()
  const lesson = layer?.startsWith('lesson:') ? layer.slice('lesson:'.length) : undefined, openLesson = (concept: string) => { open(`lesson:${concept}`) }
  /** What a place shows stays still while it is open. */
  const [openedAt, setOpenedAt] = useState(Date.now)
  const locale = isLocale(preferences.locale) ? preferences.locale : detectLocale(navigator.languages)
  const { scene, dark } = useAppearance(preferences, locale)

  // The back button can also close the study screen, so pausing follows the layer and not a button.
  const studying = layer === 'study' ? student : undefined
  useEffect(() => {
    if (!studying) return undefined
    void studying.begin()
    return () => { void studying.leave(); studying.seen() }
  }, [studying])

  return (
    <LanguageProvider locale={locale}>
      {scene && <Scene images={scene.images} calm={layer === 'study'} />}
      <Rescue>
        {screen.at !== 'home' ? <ProfilesScreen profiles={profiles} screen={screen} />
          : lesson !== undefined && screen.student.content.graph.has(lesson) ? <LessonScreen key={lesson} student={screen.student} concept={lesson} onOpen={openLesson} onClose={() => { close() }} />
          : layer === 'topics' ? <TopicsScreen student={screen.student} now={openedAt} onOpen={openLesson} onClose={() => { close() }} />
          : layer === 'history' ? <HistoryScreen student={screen.student} now={openedAt} onClose={() => { close() }} />
            : layer === 'progress' ? <ProgressScreen student={screen.student} now={openedAt} onOpen={openLesson} onClose={() => { close() }} />
              : layer === 'world' && preferences.world ? <WorldScreen student={screen.student} dark={dark} onClose={() => { close() }} />
                : layer !== 'study' ? <HomeScreen student={screen.student} named={profiles.list.length > 1} onStart={() => { keepStorage(); open('study') }} onOpen={(place) => { setOpenedAt(Date.now()); open(place) }} />
                  : screen.student.ended ? <SummaryScreen student={screen.student} end={screen.student.ended} onClose={() => { close() }} />
                    : <StudyScreen student={screen.student} onPause={() => { close() }} />}
        {layer !== 'study' && <Notices profiles={profiles} student={student} temporary={temporary} />}
        {student && layer === 'settings' && <SettingsDialog key={student.profile.id} profiles={profiles} student={student} onClose={() => { close() }} onLeave={close} />}
      </Rescue>
    </LanguageProvider>
  )
}

/** Applies the preferences to the page. Returns the scenery to draw, if the style has any. */
function useAppearance(preferences: Preferences, locale: string) {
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
  return { scene, dark }
}

function Notices({ profiles, student, temporary }: { profiles: Profiles; student: Student | undefined; temporary: boolean }) {
  const { t, locale } = useLanguage()
  const { notice } = profiles
  return (
    <div className="notices" aria-live="polite">
      {temporary && <p className="notice">{t('noticeTemporary')}</p>}
      {student?.unsaved && <p className="notice">{t('noticeUnsaved')}</p>}
      {notice && student && (
        <div className="notice">
          <p>{notice.kind === 'restored' ? t('noticeRestored', { date: formatDate(notice.from, locale) }) : t('noticeLost')}</p>
          <Button onClick={() => { profiles.dismissNotice() }}>{t('understood')}</Button>
        </div>
      )}
    </div>
  )
}
