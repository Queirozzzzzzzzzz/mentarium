import { useEffect, useMemo, useState } from 'react'
import type { Student } from '../app/student.ts'
import regions from '../assets/world/regions.json'
import { icons, Landscape, ProgressBar } from '../design/index.ts'
import { formatDate } from '../i18n/index.ts'
import { areas, levels, type Area } from '../knowledge/content.ts'
import { levelOf, worldOf, type Achievements, type Evidence } from '../world/growth.ts'
import { useLanguage } from './language.tsx'
import { PlaceScreen, Section } from './PlaceScreen.tsx'
import { regionsPicture, worldPicture } from './scenes.ts'

const newest = 12
/** The file lists the regions from far to near. */
const drawingOrder = Object.keys(regions) as Area[]

export function WorldScreen({ student, dark, onClose }: { student: Student; dark: boolean; onClose: () => void }) {
  const { t } = useLanguage(), { growth } = student, { achievements, xp } = growth
  const present = useMemo(() => new Set([...student.content.graph.values()].map(({ concept }) => concept.area)), [student])
  const { stage, regions: grown } = worldOf(achievements), { level, from, next } = levelOf(xp)
  const [chosen, setChosen] = useState<Area>()
  useEffect(() => { void student.keepGrowth() }, [student])
  const name = t(`worldLevel-${level}` as 'worldLevel-0')
  const toNext = next === undefined ? t('worldTop', { xp }) : t('worldXp', { xp, next })
  const earned = Object.entries(achievements).filter(([id]) => !id.startsWith('region-') && !id.startsWith('stage-')).sort(([a, { at }], [b, other]) => other.at - at || (a < b ? -1 : 1))
  const recent = growth.gains.slice(-newest).reverse()
  return (
    <PlaceScreen title={t('world')} onClose={onClose}>
      <Section title={t(`stage-${stage}` as 'stage-1')} note={t('worldNote')}>
        <Landscape image={worldPicture(dark, stage)} width={1600} height={900} label={t('worldPicture', { stage: t(`stage-${stage}` as 'stage-1') })}
          patches={drawingOrder.filter((area) => grown[area] > 1).map((area) => { const { left, top, wide, high, at } = regions[area]; return { image: regionsPicture(dark, grown[area]), left, top, wide, high, at } })}>
          {areas.map((area) => {
            const { x, y, width, height } = regions[area]
            return (
              <button key={area} type="button" className="region" data-region={area} data-stage={grown[area]} aria-pressed={chosen === area} style={{ left: `${100 * x}%`, top: `${100 * y}%`, width: `${100 * width}%`, height: `${85 * height}%` }} onClick={() => { setChosen(chosen === area ? undefined : area) }}>
                <span>{t(`area-${area}`)}</span>
              </button>
            )
          })}
        </Landscape>
        <div className="world__about" aria-live="polite">
          {chosen ? <Grown title={t(`area-${chosen}`)} prefix={`region-${chosen}`} part="region" achievements={achievements} student={student} empty={t(present.has(chosen) ? 'regionEmpty' : 'regionNoTopics')} />
            : <Grown title={t('worldWhole')} prefix="stage" part="landscape" achievements={achievements} student={student} empty={t('worldEmpty')} />}
        </div>
      </Section>
      <Section title={t('worldLevelTitle', { level: level + 1, name })} note={t('xpNote')}>
        <ProgressBar value={next === undefined ? 1 : (xp - from) / (next - from)} label={t('worldProgress')} text={toNext} />
        <p className="world__xp" data-xp={xp}>{toNext}</p>
        {recent.length > 0 && (
          <ul className="world__gains">
            {recent.map((gain) => (
              <li key={`${gain.kind} ${gain.concept} ${gain.level}`}>
                <strong>{t('xpGain', { xp: gain.xp })}</strong>
                <span>{t(`gain-${gain.kind}`)}{gain.known && gain.kind === 'mastered' && <span className="world__known">{t('alreadyKnown')}</span>}<Proof evidence={gain} student={student} /></span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section title={t('achievements')} note={t('achievementsNote')}>
        {earned.length === 0 ? <p>{t('achievementsNone')}</p> : <ul className="world__list">{earned.map(([id, evidence]) => <li key={id} data-achievement={id}>{icons.star}<span><strong><AchievementName id={id} /></strong><Proof evidence={evidence} student={student} /></span></li>)}</ul>}
      </Section>
    </PlaceScreen>
  )
}

/** What has grown, newest first, each with the answer that made it grow. */
function Grown({ title, prefix, part, achievements, student, empty }: { title: string; prefix: string; part: 'region' | 'landscape'; achievements: Achievements; student: Student; empty: string }) {
  const { t } = useLanguage()
  const list = [6, 5, 4, 3, 2].flatMap((stage) => { const evidence = achievements[`${prefix}-${stage}`]; return evidence ? [{ stage, evidence }] : [] })
  return (
    <>
      <h3>{title}</h3>
      {list.length === 0 ? <p>{empty}</p> : <ul className="world__list">{list.map(({ stage, evidence }) => <li key={stage} data-stage={stage}>{icons.growth}<span><strong>{t(`${part}-${stage}` as 'region-2')}</strong><Proof evidence={evidence} student={student} /></span></li>)}</ul>}
    </>
  )
}

export function AchievementName({ id }: { id: string }) {
  const { t } = useLanguage()
  const [, kind, count] = /^(mastered|remembered)-(\d+)$/.exec(id) ?? []
  if (kind) return t(`achievement-${kind as 'mastered'}`, { count: Number(count) })
  return t(`achievement-${id}` as 'achievement-first-mastered')
}

function Proof({ evidence: { at, concept, level }, student }: { evidence: Evidence; student: Student }) {
  const { t, locale } = useLanguage(), title = student.content.index.titles[concept]?.[locale]
  return <small>{formatDate(at, locale)}{title && ` · ${title}`} · {t(`level-${levels[level]!}`)}</small>
}
