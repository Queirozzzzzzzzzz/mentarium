import { useState } from 'react'
import type { Profiles } from '../app/profiles.ts'
import type { Student } from '../app/student.ts'
import { Button, Dialog, Pick } from '../design/index.ts'
import { formatDate, isLocale } from '../i18n/index.ts'
import type { Preferences } from '../persistence/preferences.ts'
import { saveFile } from '../platform/index.ts'
import { CopyFile } from './CopyFile.tsx'
import { useLanguage } from './language.tsx'
import { NameField } from './ProfilesScreen.tsx'
import { useStore } from './useStore.ts'

/** Each language is always shown in its own name, so it can be found by its speakers. */
const languageNames = { 'en-US': 'English', 'pt-BR': 'Português (Brasil)' } as const
const styles = [['modern', 'styleModern'], ['aero', 'styleAero']] as const
const themes = [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']] as const

export function SettingsDialog({ profiles, student, onClose, onLeave }: { profiles: Profiles; student: Student; onClose: () => void; /** Closes, then does something that changes the student. */ onLeave: (then: () => void) => void }) {
  const { t, locale } = useLanguage()
  useStore(student)
  const [deleting, setDeleting] = useState(false)
  const { preferences } = student
  const onChange = (next: Preferences) => { void student.setPreferences(next) }
  if (deleting) return <DeleteDialog profiles={profiles} student={student} onClose={() => { setDeleting(false) }} onDelete={() => { onLeave(() => { void profiles.remove(student) }) }} />
  const chosen = isLocale(preferences.locale) ? preferences.locale : ''
  return (
    <Dialog title={t('settings')} closeLabel={t('close')} onClose={onClose}>
      <div className="settings">
        <label className="settings__group">
          <span>{t('language')}</span>
          <select className="field" value={chosen} onChange={(event) => onChange({ ...preferences, locale: event.target.value || null })}>
            <option value="">{t('languageAuto')}</option>
            {Object.entries(languageNames).map(([value, name]) => <option key={value} value={value} lang={value}>{name}</option>)}
          </select>
        </label>
        {locale !== 'pt-BR' && <p className="settings__note">{t('examLanguageNote')}</p>}
        <fieldset className="settings__group">
          <legend>{t('visualStyle')}</legend>
          <div className="settings__choices">
            {styles.map(([style, label]) => <Pick key={style} type="radio" name="style" checked={preferences.style === style} onChange={() => onChange({ ...preferences, style })}>{t(label)}</Pick>)}
          </div>
        </fieldset>
        <fieldset className="settings__group">
          <legend>{t('appearance')}</legend>
          <div className="settings__choices">
            {themes.map(([theme, label]) => <Pick key={theme} type="radio" name="theme" checked={preferences.theme === theme} onChange={() => onChange({ ...preferences, theme })}>{t(label)}</Pick>)}
          </div>
        </fieldset>
        <Pick type="checkbox" name="animations" checked={preferences.animations} onChange={() => onChange({ ...preferences, animations: !preferences.animations })}>{t('animations')}</Pick>
        <Pick type="checkbox" name="world" checked={preferences.world} onChange={() => onChange({ ...preferences, world: !preferences.world })}>{t('worldSetting')}</Pick>
        <hr className="settings__line" />
        <StudentName profiles={profiles} student={student} />
        <Button onClick={() => { onLeave(() => { void profiles.choose() }) }}>{t('changeStudent')}</Button>
        <section className="settings__section">
          <h3>{t('copyTitle')}</h3>
          <p className="settings__small">{t('copyNote')}</p>
          <SaveCopy profiles={profiles} student={student} />
          <CopyFile profiles={profiles} onOpened={onClose} />
        </section>
        <Button onClick={() => { setDeleting(true) }}>{t('deleteStudent')}</Button>
      </div>
    </Dialog>
  )
}

function StudentName({ profiles, student }: { profiles: Profiles; student: Student }) {
  const { t } = useLanguage()
  const [name, setName] = useState(student.profile.name)
  return <NameField label={t('studentName')} value={name} onChange={(next) => { setName(next); if (next.trim() !== '') void profiles.rename(student, next.trim()) }} />
}

function SaveCopy({ profiles, student }: { profiles: Profiles; student: Student }) {
  const { t, locale } = useLanguage()
  const [failed, setFailed] = useState(false)
  const save = async () => {
    setFailed(false)
    try {
      const { name, text } = await profiles.exportFile(student)
      if (await saveFile(name, text)) await student.exported()
    } catch (error) { console.warn(error); setFailed(true) }
  }
  return (
    <>
      <Button onClick={() => { void save() }}>{t('saveCopy')}</Button>
      <p className="settings__small" aria-live="polite">{failed ? t('copyNotSaved') : student.exportedAt > 0 ? t('copyLast', { date: formatDate(student.exportedAt, locale) }) : t('copyNever')} {t('copyPrivate')}</p>
    </>
  )
}

function DeleteDialog({ profiles, student, onClose, onDelete }: { profiles: Profiles; student: Student; onClose: () => void; onDelete: () => void }) {
  const { t } = useLanguage()
  return (
    <Dialog title={t('deleteTitle', { name: student.profile.name })} closeLabel={t('cancel')} onClose={onClose} actions={<Button onClick={onDelete}>{t('deleteConfirm')}</Button>}>
      <div className="settings">
        <p>{t('deleteNote')}</p>
        <SaveCopy profiles={profiles} student={student} />
      </div>
    </Dialog>
  )
}
