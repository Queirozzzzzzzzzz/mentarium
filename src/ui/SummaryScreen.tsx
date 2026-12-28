import { useEffect, useRef } from 'react'
import type { Student } from '../app/student.ts'
import type { EndReason } from '../study/study.ts'
import { Button, Panel } from '../design/index.ts'
import { levels } from '../knowledge/content.ts'
import { useLanguage } from './language.tsx'
import { reasonMessage } from './reasons.ts'
import { AchievementName } from './WorldScreen.tsx'

export function SummaryScreen({ student, end, onClose }: { student: Student; end: EndReason; onClose: () => void }) {
  const { t, locale } = useLanguage()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const { minutes, questions, right, learned, practised } = student.study.summary, { titles } = student.content.index
  const others = practised.filter((id) => !learned.some(({ concept }) => concept === id))
  return (
    <main className="study summary">
      <Panel className="study__card">
        <h1 ref={heading} tabIndex={-1} className="message__title">{t('summaryTitle')}</h1>
        <p>{t(reasonMessage({ end }))}</p>
        <p className="summary__numbers">{t('summaryMinutes', { count: Math.round(minutes) })}</p>
        {questions > 0 && <p className="summary__numbers">{t('summaryQuestions', { count: questions, right })}</p>}
        {learned.length > 0 && (
          <>
            <h2>{t('summaryLearned')}</h2>
            <ul>{learned.map(({ concept, level }) => <li key={concept}>{titles[concept]?.[locale]} <span className="summary__level">{t(`level-${levels[level]!}`)}</span></li>)}</ul>
          </>
        )}
        {others.length > 0 && <><h2>{t('summaryPractised')}</h2><ul>{others.map((id) => <li key={id}>{titles[id]?.[locale]}</li>)}</ul></>}
        {student.preferences.world && <Earned student={student} />}
        {student.needsCopy && <p className="summary__copy">{t('copyReminder')}</p>}
        <div className="study__actions"><Button primary onClick={onClose}>{t('backHome')}</Button></div>
      </Panel>
    </main>
  )
}

/** What this session made grow. Nothing is shown when nothing did: that is not a failure. */
function Earned({ student }: { student: Student }) {
  const { t } = useLanguage()
  const since = student.study.events.findLast(({ type }) => type === 'session_started')?.at ?? 0
  const { gains, achievements } = student.growth, xp = gains.reduce((sum, gain) => sum + (gain.at >= since ? gain.xp : 0), 0)
  const fresh = Object.entries(achievements).filter(([, { at }]) => at >= since).map(([id]) => id)
  if (xp === 0 && fresh.length === 0) return null
  const grew = fresh.some((id) => id.startsWith('region-') || id.startsWith('stage-')), named = fresh.filter((id) => !id.startsWith('region-') && !id.startsWith('stage-'))
  return (
    <>
      <h2>{t(grew ? 'worldGrew' : 'world')}</h2>
      <p data-earned={xp}>{t('xpGain', { xp })}</p>
      {named.length > 0 && <ul>{named.map((id) => <li key={id}><AchievementName id={id} /></li>)}</ul>}
    </>
  )
}
