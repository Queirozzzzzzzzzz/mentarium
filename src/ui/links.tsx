/** Links that leave the app. All of them are optional, and none sends anything about the student. */
import type { ReactNode } from 'react'
import { levels, type ConceptText, type Level } from '../knowledge/content.ts'
import { useLanguage } from './language.tsx'
import { reportAddress, searchPlaces } from './outside.ts'

/** Opens in the browser, or in the app that the device has for it. The other side is not told where the student came from. */
export const OutsideLink = ({ href, children }: { href: string; children: ReactNode }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>

/** `level` chooses the words for what is being studied: its own, or those of the nearest level below. Without it, all are shown. */
export function SearchWords({ search, level }: { search: ConceptText['search']; level?: Level }) {
  const { t } = useLanguage()
  const available = levels.filter((other) => search?.[other])
  const nearest = level && (available.findLast((other) => levels.indexOf(other) <= levels.indexOf(level)) ?? available[0])
  const chosen = nearest ? [nearest] : available
  if (chosen.length === 0) return null
  return (
    <div className="search">
      {chosen.map((each) => (
        <div key={each} data-level={each}>
          {chosen.length > 1 && <h3>{t(`level-${each}`)}</h3>}
          <ul>
            {(['youtube', 'google'] as const).flatMap((place) => search![each]![place].map((words) => (
              <li key={place + words}><OutsideLink href={searchPlaces[place].address(words)}><strong>{searchPlaces[place].name}</strong> {words}</OutsideLink></li>
            )))}
          </ul>
        </div>
      ))}
      <p className="search__note">{t('searchNote')}</p>
    </div>
  )
}

export function ReportLink({ title, concept, item, version }: { title: string; concept: string; item?: string; version: string }) {
  const { t, locale } = useLanguage()
  const place = [concept, item].filter(Boolean).join(' / ')
  return <p className="report"><OutsideLink href={reportAddress(t('reportSubject', { title }), t('reportBody', { place, version, locale }))}>{t('report')}</OutsideLink></p>
}
