import { Dialog, Pick } from '../design/index.ts'
import { isLocale } from '../i18n/index.ts'
import type { Preferences } from '../persistence/preferences.ts'
import { useLanguage } from './language.tsx'

/** Each language is always shown in its own name, so it can be found by its speakers. */
const languageNames = { 'en-US': 'English', 'pt-BR': 'Português (Brasil)' } as const
const styles = [['modern', 'styleModern'], ['aero', 'styleAero']] as const
const themes = [['auto', 'themeAuto'], ['light', 'themeLight'], ['dark', 'themeDark']] as const

interface Props { preferences: Preferences; onChange: (preferences: Preferences) => void; onClose: () => void }

export function SettingsDialog({ preferences, onChange, onClose }: Props) {
  const { t, locale } = useLanguage()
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
      </div>
    </Dialog>
  )
}
