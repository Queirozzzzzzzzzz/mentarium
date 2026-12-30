import { useMemo, useState } from 'react'
import type { Student } from '../app/student.ts'
import { studyDay } from '../core/time.ts'
import { Button } from '../design/index.ts'
import { formatDate } from '../i18n/index.ts'
import { levels } from '../knowledge/content.ts'
import { historyOf, total, type Answers } from '../progress/history.ts'
import { countStandings, progressOf, readinessOf, retentionOf, standings, type AreaProgress, type ConceptProgress } from '../progress/metrics.ts'
import { useLanguage } from './language.tsx'
import { PlaceScreen, Section } from './PlaceScreen.tsx'
import { standingMarks as marks } from './standings.ts'

const examNames = { enem: 'ENEM', fuvest: 'Fuvest', ita: 'ITA' } as const
const percent = (value: number) => Math.round(100 * value)

export function ProgressScreen({ student, now, onOpen, onClose }: { student: Student; now: number; onOpen: (concept: string) => void; onClose: () => void }) {
  const { t } = useLanguage()
  const { events, state } = student.study, { graph } = student.content
  const { answers, areas, recent } = useMemo(() => {
    const { answers } = historyOf(events), offset = -new Date(now).getTimezoneOffset(), today = studyDay(now, offset)
    return { answers, areas: progressOf(state, graph, answers, now), recent: answers.filter(({ day }) => day > today - 30) }
  }, [events, state, graph, now])
  const concepts = areas.flatMap((area) => area.concepts), counts = countStandings(concepts), retention = retentionOf(concepts)
  return (
    <PlaceScreen title={t('progress')} onClose={onClose}>
      <Section title={t('mapTitle')} tag={{ kind: 'estimate', label: t('tagEstimate') }} note={t('mapNote')}>
        <ul className="legend legend--counts">{standings.map((standing) => <li key={standing} data-standing={standing}>{marks[standing]}<strong>{counts[standing]}</strong> {t(`standing-${standing}`)}</li>)}</ul>
        <div className="map">{areas.map((area) => <AreaMap key={area.area} area={area} student={student} onOpen={onOpen} />)}</div>
        <p className="section__note">{t('mapCoverage', { count: concepts.length })}</p>
      </Section>
      <Section title={t('answersTitle')} tag={{ kind: 'measured', label: t('tagMeasured') }} note={t('answersNote')}>
        {answers.length === 0 ? <p>{t('answersNone')}</p> : <dl className="figures"><Figures label={t('answersPeriod')} answers={total(recent)} /><Figures label={t('answersAll')} answers={total(answers)} /></dl>}
      </Section>
      <Section title={t('retentionTitle')} tag={{ kind: 'estimate', label: t('tagEstimate') }} note={t('retentionNote')}>
        <p data-figure="retention">{retention === undefined ? t('retentionNone') : t('retentionLine', { percent: percent(retention) })}</p>
      </Section>
      <Section title={t('readinessTitle')} tag={{ kind: 'indicator', label: t('tagIndicator') }} note={t('readinessNote')}>
        <dl className="figures">
          {readinessOf(state, graph, concepts).map(({ exam, ready, total: all }) => <div key={exam} data-figure={exam}><dt>{examNames[exam]}</dt><dd>{all === 0 ? t('readinessNone') : t('readinessLine', { ready, total: all })}</dd></div>)}
        </dl>
      </Section>
      <Section title={t('officialTitle')} tag={{ kind: 'official', label: t('tagOfficial') }} note={t('officialNote')} />
    </PlaceScreen>
  )
}

function Figures({ label, answers: { questions, right, helped, self } }: { label: string; answers: Answers }) {
  const { t } = useLanguage()
  return (
    <div>
      <dt>{label}</dt>
      <dd>{t('answersLine', { right, questions })}{helped > 0 && <><br />{t('answersHelped', { count: helped })}</>}{self > 0 && <><br />{t('daySelf', { count: self })}</>}</dd>
    </div>
  )
}

function AreaMap({ area: { area, concepts, answers }, student, onOpen }: { area: AreaProgress; student: Student; onOpen: (concept: string) => void }) {
  const { t, locale } = useLanguage()
  const [chosen, setChosen] = useState<string>()
  const { titles } = student.content.index
  return (
    <section className="map__area" data-area={area}>
      <h3>{t(`area-${area}`)} <small>{t('areaMastered', { count: concepts.filter(({ level }) => level >= 0).length, total: concepts.length })}</small></h3>
      <ul>
        {concepts.map((concept) => (
          <li key={concept.id}>
            <button type="button" className="topic" data-standing={concept.standing} data-concept={concept.id} aria-expanded={chosen === concept.id} onClick={() => { setChosen(chosen === concept.id ? undefined : concept.id) }}>
              {marks[concept.standing]}
              <span>{titles[concept.id]![locale]}<span className="visually-hidden">, {t(`standing-${concept.standing}`)}</span></span>
            </button>
            {chosen === concept.id && <TopicDetails concept={concept} student={student} onOpen={onOpen} />}
          </li>
        ))}
      </ul>
      {answers.questions > 0 && <p className="section__note">{t('topicAnswers', answers)}</p>}
    </section>
  )
}

function TopicDetails({ concept: { id, standing, level, answers, answeredAt, recall, reviewAt }, student, onOpen }: { concept: ConceptProgress; student: Student; onOpen: (concept: string) => void }) {
  const { t, locale } = useLanguage()
  const { graph, index: { titles } } = student.content, needs = graph.get(id)!.prerequisites.map((needed) => titles[needed.id]![locale])
  return (
    <div className="topic__details">
      <p><strong>{t(`standing-${standing}`)}</strong></p>
      {level >= 0 && <p>{t('topicLevel', { level: t(`level-${levels[level]!}`) })}</p>}
      <p>{answers.questions > 0 ? t('topicAnswers', answers) : t('topicNever')}</p>
      {answeredAt !== undefined && <p>{t('topicLast', { date: formatDate(answeredAt, locale) })}</p>}
      {recall !== undefined && <p>{t('topicRecall', { percent: percent(recall) })}</p>}
      {reviewAt !== undefined && standing !== 'needs-review' && <p>{t('topicReview', { date: formatDate(reviewAt, locale) })}</p>}
      {needs.length > 0 && <p>{t('topicNeeds', { topics: needs.join(', ') })}</p>}
      <Button onClick={() => { onOpen(id) }}>{t('openLesson')}</Button>
    </div>
  )
}
