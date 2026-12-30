import { useState } from 'react'
import type { Student } from '../app/student.ts'
import { Panel } from '../design/index.ts'
import { standingOf } from '../engine/state.ts'
import { areas } from '../knowledge/content.ts'
import { useLanguage } from './language.tsx'
import { PlaceScreen, Section } from './PlaceScreen.tsx'
import { standingMarks } from './standings.ts'

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Every topic there is, open at any time. What the plan chooses for the day plays no part here. */
export function TopicsScreen({ student, now, onOpen, onClose }: { student: Student; now: number; onOpen: (concept: string) => void; onClose: () => void }) {
  const { t, locale } = useLanguage()
  const [wanted, setWanted] = useState('')
  const { index: { concepts, titles } } = student.content
  const found = concepts.filter(({ id }) => plain(titles[id]![locale]).includes(plain(wanted.trim())))
  return (
    <PlaceScreen title={t('topics')} onClose={onClose}>
      <Panel className="section">
        <p>{t('topicsNote')}</p>
        <label className="topics__find"><span>{t('findTopic')}</span><input type="search" className="field" autoComplete="off" value={wanted} onChange={(event) => { setWanted(event.target.value) }} /></label>
        <p className="visually-hidden" aria-live="polite">{t('topicsFound', { count: found.length })}</p>
      </Panel>
      {found.length === 0 && <Panel className="section"><p>{t('topicsNone')}</p></Panel>}
      {areas.filter((area) => found.some((concept) => concept.area === area)).map((area) => (
        <Section key={area} title={t(`area-${area}`)}>
          <ul className="topics">
            {found.filter((concept) => concept.area === area).map(({ id }) => {
              const { standing } = standingOf(student.study.state.concepts[id], now)
              return (
                <li key={id}>
                  <button type="button" className="topic" data-standing={standing} data-concept={id} onClick={() => { onOpen(id) }}>
                    {standingMarks[standing]}<span>{titles[id]![locale]}<small>{t(`standing-${standing}`)}</small></span>
                  </button>
                </li>
              )
            })}
          </ul>
        </Section>
      ))}
    </PlaceScreen>
  )
}
