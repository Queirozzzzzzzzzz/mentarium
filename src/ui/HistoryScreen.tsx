import { useMemo, useState } from 'react'
import type { Student } from '../app/student.ts'
import { minute, studyDay } from '../core/time.ts'
import { icons } from '../design/index.ts'
import { config } from '../engine/config.ts'
import { formatDate, type Locale } from '../i18n/index.ts'
import { historyOf, statusOf, weeksOf, type Day, type DayStatus } from '../progress/history.ts'
import { useLanguage } from './language.tsx'
import { PlaceScreen, Section } from './PlaceScreen.tsx'

const marks: Partial<Record<DayStatus, typeof icons.check>> = { completed: icons.check, partial: icons.half, none: icons.dashed }
/** Day numbers are calendar days, whatever the time zone. */
const written = (day: number, locale: Locale, options: Intl.DateTimeFormatOptions) => formatDate(day * 86_400_000, locale, { ...options, timeZone: 'UTC' })

export function HistoryScreen({ student, now, onClose }: { student: Student; now: number; onClose: () => void }) {
  const { t, locale } = useLanguage()
  const { days } = useMemo(() => historyOf(student.study.events), [student.study.events])
  const today = studyDay(now, -new Date(now).getTimezoneOffset(), config.time.startsAtHour)
  const [{ year, month }, setMonth] = useState(() => { const date = new Date(today * 86_400_000); return { year: date.getUTCFullYear(), month: date.getUTCMonth() } })
  const go = (step: number) => { const date = new Date(Date.UTC(year, month + step, 1)); setMonth({ year: date.getUTCFullYear(), month: date.getUTCMonth() }) }

  const records = new Map(days.map((day) => [day.day, day])), weeks = weeksOf(year, month), shown = weeks.flat().filter((day) => day !== undefined)
  const studied = shown.flatMap((day) => { const record = records.get(day); return record && ['completed', 'partial'].includes(statusOf(day, record, days[0]?.day, today)) ? [record] : [] }).reverse()
  const name = written(shown[0]!, locale, { month: 'long', year: 'numeric' })
  return (
    <PlaceScreen title={t('history')} onClose={onClose}>
      <Section title={name} note={t('historyNote')}>
        <div className="calendar__move">
          <button type="button" className="key" aria-label={t('previousMonth')} onClick={() => { go(-1) }}>{icons.back}</button>
          <button type="button" className="key" aria-label={t('nextMonth')} onClick={() => { go(1) }}>{icons.forward}</button>
        </div>
        <table className="calendar">
          <caption className="visually-hidden">{name}</caption>
          <thead><tr>{weeks[1]!.map((day) => <th key={day} scope="col"><abbr title={written(day!, locale, { weekday: 'long' })}>{written(day!, locale, { weekday: 'short' }).slice(0, 3)}</abbr></th>)}</tr></thead>
          <tbody>
            {weeks.map((week, i) => (
              <tr key={i}>
                {week.map((day, j) => {
                  if (day === undefined) return <td key={j} />
                  const status = statusOf(day, records.get(day), days[0]?.day, today)
                  return (
                    <td key={j} data-status={status} aria-current={day === today ? 'date' : undefined}>
                      <span className="calendar__day">{written(day, locale, { day: 'numeric' })}</span>
                      <span className="calendar__mark">{marks[status]}</span>
                      {status !== 'outside' && <span className="visually-hidden">{t(`day-${status}`)}</span>}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="legend">{(['completed', 'partial', 'none'] as const).map((status) => <li key={status} data-status={status}>{marks[status]}{t(`day-${status}`)}</li>)}</ul>
      </Section>
      <Section title={t('dayDetails')}>
        {studied.length === 0 ? <p>{t('noDays')}</p> : <ul className="days">{studied.map((record) => <DayLine key={record.day} record={record} student={student} />)}</ul>}
      </Section>
    </PlaceScreen>
  )
}

function DayLine({ record, student }: { record: Day; student: Student }) {
  const { t, locale } = useLanguage(), { titles } = student.content.index
  return (
    <li data-day={record.day}>
      <h3>{written(record.day, locale, { weekday: 'long', day: 'numeric', month: 'long' })}</h3>
      <p>
        {t(record.completed ? 'day-completed' : 'day-partial')} · {t('dayMinutes', { count: Math.floor(record.ms / minute) })}
      </p>
      {record.questions > 0 && <p>{t('dayQuestions', record)}</p>}
      {record.self > 0 && <p>{t('daySelf', { count: record.self })}</p>}
      {record.lessons > 0 && <p>{t('dayLessons', { count: record.lessons })}</p>}
      {record.readMs > 0 && <p>{t('dayRead', { count: Math.max(1, Math.round(record.readMs / minute)) })}</p>}
      <p className="days__topics">{record.concepts.map((id) => titles[id]?.[locale]).filter(Boolean).join(' · ')}</p>
    </li>
  )
}
