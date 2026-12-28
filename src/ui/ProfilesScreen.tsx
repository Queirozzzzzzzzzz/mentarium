import { useId, useState, type ReactNode } from 'react'
import type { Profiles, Screen } from '../app/profiles.ts'
import { Button, Panel } from '../design/index.ts'
import { formatDate } from '../i18n/index.ts'
import { CopyFile } from './CopyFile.tsx'
import { useLanguage } from './language.tsx'

export function NameField({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const id = useId()
  return <div><label className="settings__label" htmlFor={id}>{label}</label><input id={id} className="field" autoComplete="off" maxLength={40} value={value} onChange={(event) => { onChange(event.target.value) }} /></div>
}

/** Everything that can be on the screen while no profile is open. */
export function ProfilesScreen({ profiles, screen }: { profiles: Profiles; screen: Exclude<Screen, { at: 'home' }> }) {
  const { t, locale } = useLanguage()
  const others = profiles.list.length > 1 && <Button onClick={() => { void profiles.choose() }}>{t('changeStudent')}</Button>
  switch (screen.at) {
    case 'profiles': return <Choose profiles={profiles} />
    case 'elsewhere': return (
      <Message title={t('elsewhereTitle')} actions={<>{others}<Button primary onClick={() => { void profiles.open(screen.profile.id, true) }}>{t('useHere')}</Button></>}>
        <p>{t('elsewhereNote', { name: screen.profile.name })}</p>
      </Message>
    )
    case 'newer': return <Message title={t('newerTitle')} actions={others}><p>{t('newerNote')}</p></Message>
    case 'unreadable': {
      const { profile, backup } = screen
      return (
        <Message title={t('unreadableTitle')} actions={
          <>
            {others}
            {backup && <Button onClick={() => { void profiles.replace(profile, backup) }}>{t('replaceWithBackup', { date: formatDate(Number(backup.split('.')[1]), locale) })}</Button>}
            <Button primary onClick={() => { void profiles.open(profile.id) }}>{t('tryAgain')}</Button>
          </>
        }><p>{t('unreadableNote', { name: profile.name })}</p></Message>
      )
    }
  }
}

const Message = ({ title, actions, children }: { title: string; actions: ReactNode; children: ReactNode }) => (
  <main className="gate"><Panel className="message"><h1 className="message__title">{title}</h1>{children}<div className="message__actions">{actions}</div></Panel></main>
)

function Choose({ profiles }: { profiles: Profiles }) {
  const { t, locale } = useLanguage()
  const [name, setName] = useState(''), ready = name.trim() !== ''
  return (
    <main className="gate">
      <Panel className="message">
        <h1 className="message__title">{t('whoStudies')}</h1>
        <ul className="students">
          {profiles.list.map((profile) => (
            <li key={profile.id}>
              <button type="button" className="button students__one" onClick={() => { void profiles.open(profile.id) }}>
                <span>{profile.name}</span><small>{t('lastUsed', { date: formatDate(profile.usedAt, locale) })}</small>
              </button>
            </li>
          ))}
        </ul>
        <form className="students__new" onSubmit={(event) => { event.preventDefault(); if (ready) void profiles.create(name.trim()) }}>
          <NameField label={t('addStudent')} value={name} onChange={setName} />
          <Button type="submit" aria-disabled={!ready}>{t('add')}</Button>
        </form>
        <CopyFile profiles={profiles} />
        <p className="settings__note">{t('studentsNote')}</p>
      </Panel>
    </main>
  )
}
