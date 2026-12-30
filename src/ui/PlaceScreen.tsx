import { useEffect, useRef, type ReactNode } from 'react'
import { Button, Panel } from '../design/index.ts'
import { useLanguage } from './language.tsx'

/** The frame of every place besides home and study: a title and a way back. */
export function PlaceScreen({ title, back, onClose, children }: { title: string; back?: string; onClose: () => void; children: ReactNode }) {
  const { t } = useLanguage()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return (
    <main className="place">
      <header className="place__bar">
        <Button onClick={onClose}>{back ?? t('backHome')}</Button>
        <h1 ref={heading} tabIndex={-1} className="place__title pill">{title}</h1>
      </header>
      {children}
    </main>
  )
}

/** `tag` says what kind of number this is, so that an estimate is never taken for a fact. */
export function Section({ title, tag, note, children }: { title: string; tag?: { kind: 'measured' | 'estimate' | 'indicator' | 'official'; label: string }; note?: string; children?: ReactNode }) {
  return (
    <Panel className={`section ${tag ? `section--${tag.kind}` : ''}`}>
      <div className="section__head"><h2>{title}</h2>{tag && <span className="section__tag">{tag.label}</span>}</div>
      {children}
      {note && <p className="section__note">{note}</p>}
    </Panel>
  )
}
