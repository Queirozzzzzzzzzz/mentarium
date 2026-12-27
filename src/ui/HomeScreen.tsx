import { GlassPanel, GlossButton, icons, OrbButton, ProgressTube } from '../aero/index.ts'
import { useLanguage } from './language.tsx'
import { activities, minutes, previewText } from './preview/activities.ts'

export type Place = 'history' | 'progress' | 'world' | 'settings'
const places = [['history', icons.calendar], ['progress', icons.growth], ['world', icons.globe], ['settings', icons.sliders]] as const

interface Props { completed: number; started: boolean; onStart: () => void; onOpen: (place: Place) => void }

export function HomeScreen({ completed, started, onStart, onOpen }: Props) {
  const { t, locale } = useLanguage()
  const text = previewText[locale]
  const stepText = t('stepOf', { step: completed + 1, total: activities.length })
  return (
    <div className="home">
      <header className="home__header"><h1 className="wordmark">{t('appName')}</h1></header>
      <main className="home__main">
        <GlassPanel className="home__card" title={<p className="home__today"><span>{t('today')}</span><span>{t('previewBadge')}</span></p>}>
          <h2 className="home__topic">{text.topic}</h2>
          <p className="home__objective">{text.objective}</p>
          {started && (
            <div className="home__progress">
              <ProgressTube value={completed / activities.length} label={t('sessionProgress')} text={stepText} />
              <p>{stepText}</p>
            </div>
          )}
          <GlossButton tone="leaf" large onClick={onStart}>{started ? t('resume') : t('start')}</GlossButton>
          <p className="home__duration">{t('duration', { count: minutes })}</p>
        </GlassPanel>
      </main>
      <nav className="home__nav" aria-label={t('navigation')}>
        {places.map(([place, icon]) => <OrbButton key={place} icon={icon} label={t(place)} onClick={() => onOpen(place)} />)}
      </nav>
    </div>
  )
}
