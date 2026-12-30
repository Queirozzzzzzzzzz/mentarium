import { useEffect } from 'react'
import type { Student } from '../app/student.ts'
import { minute } from '../core/time.ts'
import { Button, icons, NavButton, Panel, ProgressBar } from '../design/index.ts'
import { useLanguage } from './language.tsx'
import { prepare } from './lessons.ts'
import { reasonMessage } from './reasons.ts'
import { useStore } from './useStore.ts'

export type Place = 'topics' | 'history' | 'progress' | 'world' | 'settings'
const places = [['topics', icons.book], ['history', icons.calendar], ['progress', icons.growth], ['world', icons.globe], ['settings', icons.sliders]] as const

/** `named` shows whose home this is, when several students share the device. */
export function HomeScreen({ student, named, onStart, onOpen }: { student: Student; named: boolean; onStart: () => void; onOpen: (place: Place) => void }) {
  const { t, locale } = useLanguage()
  useStore(student)
  const { upcoming } = student, minutes = Math.floor(student.today / minute), limit = student.limit / minute
  const next = 'activity' in upcoming ? upcoming.activity.concept : undefined
  // So that the first activity appears at once.
  useEffect(() => { if (next) void prepare(student.content, next) }, [student, next])
  const time = t('timeToday', { minutes, limit })
  return (
    <div className="home">
      <header className="home__header"><h1 className="wordmark">{t('appName')}</h1></header>
      <main className="home__main">
        <Panel className="home__card" title={<p className="home__today"><span>{t('today')}</span>{named && <span>{student.profile.name}</span>}</p>}>
          <h2 className="home__topic">{next ? student.content.index.titles[next]![locale] : t('doneToday')}</h2>
          <p className="home__objective">{t(reasonMessage('end' in upcoming ? upcoming : { why: upcoming.activity.why }))}</p>
          {minutes > 0 && <div className="home__progress"><ProgressBar value={minutes / limit} label={t('timeStudied')} text={time} /><p>{time}</p></div>}
          {next && <Button primary large onClick={onStart}>{t(student.unfinished ? 'resume' : 'start')}</Button>}
          {next && <p className="home__duration">{t('timeLeft', { count: Math.max(1, limit - minutes) })}</p>}
        </Panel>
      </main>
      <nav className="home__nav" aria-label={t('navigation')}>
        {places.filter(([place]) => place !== 'world' || student.preferences.world).map(([place, icon]) => <NavButton key={place} icon={icon} label={t(place)} onClick={() => { onOpen(place) }} />)}
      </nav>
    </div>
  )
}
