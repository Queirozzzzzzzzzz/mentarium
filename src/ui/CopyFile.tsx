import { useRef, useState } from 'react'
import type { Profiles, ReadFile } from '../app/profiles.ts'
import { Button } from '../design/index.ts'
import { formatDate } from '../i18n/index.ts'
import type { FileProblem } from '../persistence/backup.ts'
import { useLanguage } from './language.tsx'

/** Chooses a saved copy, tells what is in it, and adds it after the student agrees. */
export function CopyFile({ profiles, onOpened }: { profiles: Profiles; onOpened?: () => void }) {
  const { t, locale } = useLanguage()
  const input = useRef<HTMLInputElement>(null)
  const [found, setFound] = useState<ReadFile | { problem: FileProblem | 'failed' }>()
  const read = async (file: File | undefined) => {
    if (!file) return
    try { setFound(profiles.readFile(await file.text())) } catch { setFound({ problem: 'unreadable' }) }
    input.current!.value = '' // Lets the same file be chosen again.
  }
  const open = async (file: ReadFile) => { try { await profiles.importFile(file); onOpened?.() } catch (error) { console.warn(error); setFound({ problem: 'failed' }) } }
  return (
    <div className="copy">
      <input ref={input} type="file" accept=".json,application/json" hidden data-testid="copy-file" onChange={(event) => { void read(event.target.files?.[0]) }} />
      <Button onClick={() => input.current!.click()}>{t('openCopy')}</Button>
      <div aria-live="polite">
        {found && 'problem' in found && <p className="copy__problem">{t(`copy-${found.problem}`)}</p>}
        {found && !('problem' in found) && (
          <section className="copy__found">
            <h3>{t('openCopyTitle')}</h3>
            <p>{t('copyOf', { name: found.profile.name, date: formatDate(found.exportedAt, locale) })}</p>
            <p>{t('copyAnswers', { count: found.events.filter(({ type }) => type === 'answer_submitted').length })}</p>
            <p>{t(found.known ? 'copyKnown' : 'copyNew')}</p>
            <div className="copy__actions"><Button onClick={() => { setFound(undefined) }}>{t('cancel')}</Button><Button primary onClick={() => { void open(found) }}>{t('openCopy')}</Button></div>
          </section>
        )}
      </div>
    </div>
  )
}
