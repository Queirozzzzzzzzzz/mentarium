/** The ways of answering a question. Each one shows what was entered, and is locked once answered. */
import { useEffect, useId, useRef, type ReactNode } from 'react'
import type { Input } from '../app/student.ts'
import { icons, Pick } from '../design/index.ts'
import { evaluate } from '../exercises/expression.ts'
import type { Instance } from '../exercises/instance.ts'
import { formatNumber, type Locale } from '../i18n/index.ts'
import type { Item, ItemText, NumericAnswer, Option, Shown } from '../knowledge/content.ts'
import { units, type UnitId } from '../knowledge/units.ts'
import { showNumber } from './contentText.ts'
import { readEntry } from './entry.ts'
import { useLanguage } from './language.tsx'
import { RichLine } from './RichText.tsx'

/** What the numbers in a text stand for, and how each is written. */
export interface Filling { values: Instance['values']; shown: Record<string, Shown> }

export const showAnswer = ({ answer, decimals, rounded, unit }: NumericAnswer, { values }: Filling, locale: Locale): string => {
  const value = evaluate(answer, values)
  return showNumber(rounded ? evaluate('round(x, d)', { x: value, d: decimals }) : value, { format: 'number', unit }, locale)
}
export function OptionText({ option, text, filling }: { option: Option; text: ItemText; filling: Filling }) {
  const { locale } = useLanguage(), written = text.options?.[option.id]
  return written !== undefined ? <RichLine text={written} {...filling} /> : showNumber(evaluate(option.value!, filling.values), option, locale)
}

interface AnswerProps { item: Item; text: ItemText; filling: Filling; input: Input; locked: boolean; onInput: (input: Partial<Input>) => void }

export function ChoiceAnswer({ item, order, text, filling, input, locked, onInput }: AnswerProps & { item: Extract<Item, { type: 'choice' }>; order: string[] }) {
  const { t } = useLanguage()
  return (
    <fieldset className="study__options" disabled={locked}>
      <legend className="visually-hidden">{t('chooseOne')}</legend>
      {order.map((id) => {
        const option = item.options.find((other) => other.id === id)!
        return (
          <Pick key={id} type="radio" name="option" value={id} checked={input.text === id} onChange={() => { onInput({ text: id }) }}>
            <OptionText option={option} text={text} filling={filling} />
            {locked && option.correct && <small className="study__right">{t('isRightOption')}</small>}
          </Pick>
        )
      })}
    </fieldset>
  )
}

export function StepsAnswer({ item, text, filling, input, locked, onInput }: AnswerProps & { item: Extract<Item, { type: 'multistep' }> }) {
  return (
    <ol className="study__steps">
      {item.steps.map((step, i) => (
        <li key={step.id}>
          <NumberField label={<RichLine text={text.steps![step.id]!} {...filling} />} unit={step.unit} typed={input.steps[i] ?? ''} locked={locked}
            onType={(typed) => { onInput({ steps: item.steps.map((_, j) => (j === i ? typed : input.steps[j] ?? '')) }) }} />
        </li>
      ))}
    </ol>
  )
}

const keys = [['−', '−', 'keyMinus'], ['/', icons.fraction, 'keyFraction'], ['^', icons.power, 'keyPower'], ['√', '√', 'keyRoot'], ['(', '(', 'keyOpen'], [')', ')', 'keyClose']] as const

/** A number, a fraction, a power, a root or a small calculation. What it was read as is always shown. */
export function NumberField({ label, unit, typed, locked, onType }: { label?: ReactNode; unit?: UnitId | undefined; typed: string; locked: boolean; onType: (typed: string) => void }) {
  const { t, locale } = useLanguage()
  const id = useId(), field = useRef<HTMLInputElement>(null), group = useRef<HTMLDivElement>(null), caret = useRef<number | null>(null)
  const value = readEntry(typed, locale)

  // Opening the on-screen keyboard or rotating the phone can leave the field outside the visible area.
  useEffect(() => {
    const reveal = () => { if (field.current === document.activeElement) group.current?.scrollIntoView({ block: 'nearest' }) }
    window.addEventListener('resize', reveal)
    return () => { window.removeEventListener('resize', reveal) }
  }, [])
  useEffect(() => {
    if (caret.current !== null) field.current?.setSelectionRange(caret.current, caret.current)
    caret.current = null
  }, [typed])

  const insert = (symbol: string) => {
    const { selectionStart, selectionEnd } = field.current!, from = selectionStart ?? typed.length
    caret.current = from + symbol.length
    field.current!.focus()
    onType(typed.slice(0, from) + symbol + typed.slice(selectionEnd ?? from))
  }
  const help = typed === '' || locked ? '' : value === null
    ? t('notANumber', { example: formatNumber(1234.5, locale), calculation: '−3/4' })
    : t('readAs', { value: showNumber(value, { format: 'number', unit }, locale) })
  const name = unit ? t('answerIn', { unit: units[unit].symbol }) : t('answerLabel')
  return (
    <div className="study__field" ref={group}>
      <label htmlFor={id}>{label ?? name}{label && unit && <span className="study__unit">{units[unit].symbol}</span>}</label>
      <input ref={field} id={id} className="field" inputMode="decimal" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={60} value={typed} readOnly={locked} aria-describedby={`${id}-help`} onChange={(event) => { onType(event.target.value) }} />
      {!locked && (
        <div className="study__keys" role="group" aria-label={t('mathKeys')}>
          {/* Keeping the focus keeps the on-screen keyboard open. */}
          {keys.map(([symbol, face, key]) => <button key={key} type="button" className="key" aria-label={t(key)} onPointerDown={(event) => { event.preventDefault() }} onClick={() => { insert(symbol) }}>{face}</button>)}
        </div>
      )}
      <p id={`${id}-help`} className="study__help" aria-live="polite">{help}</p>
    </div>
  )
}

/** A longer answer, which the student compares with a solution. */
export function WrittenAnswer({ text, filling, input, rubric, locked, onInput }: AnswerProps & { rubric: string[] }) {
  const { t } = useLanguage()
  const id = useId()
  return (
    <>
      <div className="study__field study__field--wide">
        <label htmlFor={id}>{t('writeAnswer')}</label>
        <textarea id={id} className="field" rows={7} maxLength={20_000} value={input.text} readOnly={locked || input.revealed} onChange={(event) => { onInput({ text: event.target.value }) }} />
      </div>
      {input.revealed && !locked && (
        <fieldset className="study__options study__rubric">
          <legend>{t('yourTurn')}</legend>
          {rubric.map((point) => (
            <Pick key={point} type="checkbox" name={point} checked={input.met.includes(point)} onChange={() => { onInput({ met: input.met.includes(point) ? input.met.filter((other) => other !== point) : [...input.met, point] }) }}>
              <RichLine text={text.rubric![point]!} {...filling} />
            </Pick>
          ))}
        </fieldset>
      )}
    </>
  )
}
