import { useEffect, useId, useRef, type FormEvent } from 'react'
import { GlassPanel, GlossButton, Pick, ProgressTube } from '../aero/index.ts'
import { formatNumber, formatReais, parseNumber } from '../i18n/index.ts'
import { useLanguage } from './language.tsx'
import { activities, previewText, type Activity } from './preview/activities.ts'

export interface StudyState { step: number; draft: string; checked: boolean }
export const initialStudy: StudyState = { step: 0, draft: '', checked: false }

interface Props { state: StudyState; onChange: (state: StudyState) => void; onPause: () => void; onFinish: () => void }

export function StudyScreen({ state, onChange, onPause, onFinish }: Props) {
  const { t, locale } = useLanguage()
  const heading = useRef<HTMLHeadingElement>(null)
  const next = useRef<HTMLDivElement>(null)
  const activity = activities[state.step]!
  const text = previewText[locale].activities[activity.id]!
  const value = activity.type === 'numeric' ? parseNumber(state.draft, locale) : null
  const ready = activity.type === 'numeric' ? value !== null : state.draft !== ''
  const correct = activity.type === 'numeric' ? value !== null && Math.abs(value - activity.answer) <= activity.tolerance : state.draft === activity.answer
  const last = state.step === activities.length - 1

  useEffect(() => { heading.current?.focus() }, [state.step])
  useEffect(() => { if (state.checked) next.current?.querySelector('button')?.focus() }, [state.checked])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (ready) onChange({ ...state, checked: true })
  }

  return (
    <main className="study">
      <header className="study__bar">
        <GlossButton onClick={onPause}>{t('pause')}</GlossButton>
        <div className="study__progress">
          <ProgressTube value={(state.step + (state.checked ? 1 : 0)) / activities.length} label={t('sessionProgress')} text={t('stepOf', { step: state.step + 1, total: activities.length })} />
        </div>
        <p className="study__step">{t('stepOf', { step: state.step + 1, total: activities.length })}</p>
      </header>
      <GlassPanel className="study__card">
        <form onSubmit={submit} noValidate>
          <p className="eyebrow">{previewText[locale].topic}</p>
          <h1 ref={heading} tabIndex={-1} className="study__prompt">{text.prompt}</h1>
          {activity.type === 'numeric'
            ? <NumericField draft={state.draft} value={value} locked={state.checked} onDraft={(draft) => onChange({ ...state, draft })} />
            : (
              <fieldset className="study__options" disabled={state.checked}>
                <legend className="visually-hidden">{t('chooseOne')}</legend>
                {activity.options.map((option) => (
                  <Pick key={option} type="radio" name={activity.id} checked={state.draft === option} onChange={() => onChange({ ...state, draft: option })}>{text.options![option]}</Pick>
                ))}
              </fieldset>
            )}
          <div aria-live="polite">
            {state.checked && (
              <section className={`feedback ${correct ? 'feedback--right' : 'feedback--retry'}`}>
                <h2>{correct ? t('correct') : t('notYet')}</h2>
                <p>{correct ? text.explanation : text.mistake}</p>
                <StepBars activity={activity} />
              </section>
            )}
          </div>
          <div className="study__actions" ref={next}>
            {state.checked
              ? <GlossButton tone="leaf" onClick={() => (last ? onFinish() : onChange({ ...initialStudy, step: state.step + 1 }))}>{last ? t('finish') : t('continue')}</GlossButton>
              : <GlossButton tone="leaf" type="submit" aria-disabled={!ready}>{t('check')}</GlossButton>}
          </div>
        </form>
      </GlassPanel>
      <p className="study__note">{t('previewNote')}</p>
    </main>
  )
}

function NumericField({ draft, value, locked, onDraft }: { draft: string; value: number | null; locked: boolean; onDraft: (draft: string) => void }) {
  const { t, locale } = useLanguage()
  const id = useId()
  const hint = draft === '' ? '' : value === null ? t('notANumber', { example: formatNumber(1234.5, locale, { minimumFractionDigits: 2 }) }) : t('readAs', { value: formatReais(value, locale) })
  return (
    <div className="study__field">
      <label htmlFor={id}>{t('answerInReais')}</label>
      <input id={id} className="well" inputMode="decimal" autoComplete="off" value={draft} readOnly={locked} aria-describedby={`${id}-hint`} onChange={(event) => onDraft(event.target.value)} />
      <p id={`${id}-hint`} className="study__hint" aria-live="polite">{hint}</p>
    </div>
  )
}

function StepBars({ activity }: { activity: Activity }) {
  const { locale } = useLanguage()
  const max = Math.max(...activity.steps)
  return (
    <ol className="bars">
      {activity.steps.map((step, index) => (
        <li key={index}><span>{formatReais(step, locale)}</span><i style={{ width: `${(step / max) * 100}%` }} /></li>
      ))}
    </ol>
  )
}
