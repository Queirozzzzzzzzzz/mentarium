import { Suspense, use, useEffect, useMemo, useRef, type FormEvent, type ReactNode } from 'react'
import type { Input, Student } from '../app/student.ts'
import { Button, Panel, ProgressBar } from '../design/index.ts'
import { minute } from '../core/time.ts'
import type { Reason } from '../engine/plan.ts'
import { checkAnswer } from '../exercises/check.ts'
import { instantiate } from '../exercises/instance.ts'
import type { Item } from '../knowledge/content.ts'
import type { Locale } from '../i18n/index.ts'
import type { Answer, View } from '../study/study.ts'
import { ChoiceAnswer, NumberField, OptionText, showAnswer, StepsAnswer, WrittenAnswer } from './answers.tsx'
import { showNumber } from './contentText.ts'
import { readEntry } from './entry.ts'
import { useLanguage } from './language.tsx'
import { prepare, type Ready } from './lessons.ts'
import { reasonMessage } from './reasons.ts'
import { Rescue } from './Rescue.tsx'
import { FormulaContext, RichLine, RichText } from './RichText.tsx'
import { useAttention } from './useAttention.ts'
import { useStore } from './useStore.ts'

type Open = Exclude<View, { stage: 'closed' }>

/** The frame around every activity: leaving, time, and what went wrong with saving. */
export function StudyScreen({ student, onPause }: { student: Student; onPause: () => void }) {
  const { t } = useLanguage()
  useStore(student)
  useAttention(student)
  const { view } = student
  const minutes = Math.floor(student.today / minute), limit = student.limit / minute, time = t('timeToday', { minutes, limit })
  // The id of what is on the screen lets the tests work out the right answer.
  return (
    <main className="study" data-activity={view.stage === 'closed' ? undefined : JSON.stringify({ stage: view.stage, id: view.id, ...view.activity })}>
      <header className="study__bar">
        <Button onClick={onPause}>{t('pause')}</Button>
        <div className="study__progress"><ProgressBar value={minutes / limit} label={t('timeStudied')} text={time} /></div>
        <p className="study__step pill">{time}</p>
      </header>
      {student.unsaved && <p className="notice" role="alert">{t('noticeUnsaved')}</p>}
      {view.stage === 'closed'
        ? student.unsaved && <Button primary onClick={() => { void student.begin() }}>{t('tryAgain')}</Button>
        : (
          <Rescue key={view.id}>
            <Suspense fallback={<Panel className="study__card"><p>{t('loading')}</p></Panel>}><ActivityCard student={student} view={view} /></Suspense>
          </Rescue>
        )}
    </main>
  )
}

function ActivityCard({ student, view }: { student: Student; view: Open }) {
  const { t, locale } = useLanguage()
  const lesson = use(prepare(student.content, view.activity.concept))
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus(); window.scrollTo(0, 0) }, [])
  const { activity } = view, item = lesson.concept.items.find(({ id }) => id === activity.item)
  return (
    <FormulaContext value={lesson.formula}>
      <Panel className="study__card">
        <h1 ref={heading} tabIndex={-1} className="study__title">{lesson.concept.text[locale].title}</h1>
        <p className="study__why"><span className="visually-hidden">{t('whyThis')} </span>{t(reasonMessage({ why: activity.why as Reason }))}</p>
        {item ? <Question student={student} view={view} lesson={lesson} item={item} /> : <Reading student={student} view={view} lesson={lesson} />}
      </Panel>
    </FormulaContext>
  )
}

interface CardProps { student: Student; view: Open; lesson: Ready }

function Reading({ student, view: { activity }, lesson }: CardProps) {
  const { t, locale } = useLanguage()
  const text = lesson.concept.text[locale], example = activity.kind === 'example' ? text.examples[activity.part!] : undefined
  return (
    <>
      <div className="study__text">
        {example
          ? (
            <>
              <h2>{t('example')}</h2>
              <RichText text={example.prompt} />
              <ol className="study__solution">{example.steps.map((step, i) => <li key={i}><RichText text={step} /></li>)}</ol>
            </>
          )
          : <RichText text={text.explanations[activity.part!]!} />}
      </div>
      <Actions><Button primary onClick={() => { void student.next() }}>{t('continue')}</Button></Actions>
    </>
  )
}
const Actions = ({ children }: { children: ReactNode }) => <div className="study__actions">{children}</div>

function answeredInput(input: Input, given: Answer['given'], locale: Locale): Input {
  const typed = (text: string, value: number) => readEntry(text, locale) === value ? text : showNumber(value, { format: 'number' }, locale)
  if (typeof given === 'number') return { ...input, text: typed(input.text, given) }
  return typeof given === 'string' ? { ...input, text: given } : { ...input, steps: given.map((value, i) => typed(input.steps[i] ?? '', value)) }
}

function Question({ student, view, lesson, item }: CardProps & { item: Item }) {
  const { t, locale } = useLanguage()
  const { seed = 0 } = view.activity
  const text = lesson.concept.text[locale].items[item.id]!
  const instance = useMemo(() => instantiate(item, seed), [item, seed])
  const filling = { values: instance.values, shown: { ...item.params, ...item.let } }
  const passage = item.passage === undefined ? undefined : lesson.concept.passages[item.passage]
  const answered = view.stage === 'feedback', written = item.type === 'open' || item.type === 'essay'
  const onInput = student.write.bind(student)
  // After a reload, the log knows the answer even if the last moments of typing were not saved.
  const input = view.stage === 'feedback' ? answeredInput(student.input, view.answer.given, locale) : student.input
  const shared = { text, filling, input, locked: answered, onInput }

  const steps = item.type === 'multistep' ? item.steps.map((_, i) => readEntry(input.steps[i] ?? '', locale)) : []
  const given = item.type === 'numeric' ? readEntry(input.text, locale)
    : item.type === 'multistep' ? (steps.every((step) => step !== null) ? steps : null)
      : input.text.trim() || null
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (given === null || answered) return
    if (!written) void student.answer(given, checkAnswer(item, instance, given))
    else if (!input.revealed) onInput({ revealed: true })
    else void student.answer(given, { correct: input.met.length === item.rubric.length, self: true })
  }

  const next = useRef<HTMLDivElement>(null)
  useEffect(() => { if (answered) next.current?.querySelector('button')?.focus() }, [answered])

  return (
    <form onSubmit={submit} noValidate>
      {passage && (
        <figure className="study__passage">
          <blockquote lang={passage.lang}><RichText text={passage.text} /></blockquote>
          <figcaption>{t('passageFrom', { source: [lesson.sources[passage.source]?.author, lesson.sources[passage.source]?.title].filter(Boolean).join(', ') })}</figcaption>
        </figure>
      )}
      <div className="study__prompt"><RichText text={text.prompt} {...filling} /></div>
      {item.type === 'choice' && <ChoiceAnswer {...shared} item={item} order={instance.optionOrder} />}
      {item.type === 'numeric' && <NumberField unit={item.unit} typed={input.text} locked={answered} onType={(typed) => { onInput({ text: typed }) }} />}
      {item.type === 'multistep' && <StepsAnswer {...shared} item={item} />}
      {written && <WrittenAnswer {...shared} item={item} rubric={item.rubric} />}
      <div aria-live="polite">
        {!answered && view.hinted && text.hint && <section className="study__hint"><h2>{t('hintTitle')}</h2><RichText text={text.hint} {...filling} /></section>}
        {written && input.revealed && !answered && <section className="feedback"><h2>{t('solution')}</h2><RichText text={text.solution} {...filling} /></section>}
        {answered && <Feedback view={view} lesson={lesson} item={item} filling={filling} />}
      </div>
      <div className="study__actions" ref={next}>
        {!answered && !view.hinted && !input.revealed && text.hint && <Button onClick={() => { void student.hint() }}>{t('hint')}</Button>}
        {answered
          ? <Button primary onClick={() => { void student.next() }}>{t('continue')}</Button>
          : <Button primary type="submit" aria-disabled={given === null}>{t(!written ? 'check' : input.revealed ? 'saveComparison' : 'compare')}</Button>}
      </div>
    </form>
  )
}

function Feedback({ view, lesson, item, filling }: { view: Extract<View, { stage: 'feedback' }>; lesson: Ready; item: Item; filling: Parameters<typeof showAnswer>[1] }) {
  const { t, locale } = useLanguage()
  const { correct, misconception } = view.answer, all = lesson.concept.text[locale], text = all.items[item.id]!
  const written = item.type === 'open' || item.type === 'essay'
  const right = item.type === 'numeric' ? showAnswer(item, filling, locale)
    : item.type === 'multistep' ? item.steps.map((step) => showAnswer(step, filling, locale)).join('; ') : undefined
  const option = item.type === 'choice' ? item.options.find((other) => other.correct) : undefined
  return (
    <section className={`feedback ${correct ? 'feedback--right' : 'feedback--retry'}`}>
      <h2>{t(written ? 'compared' : correct ? 'correct' : 'notYet')}</h2>
      {written && <p>{t(correct ? 'comparedAll' : 'comparedKept')}</p>}
      {right !== undefined && <p className="feedback__answer">{t('rightAnswer', { answer: right })}</p>}
      {!correct && option && <p className="feedback__answer"><OptionText option={option} text={text} filling={filling} /></p>}
      {!correct && misconception && all.misconceptions[misconception] && <><h3>{t('likelyCause')}</h3><p><RichLine text={all.misconceptions[misconception]} /></p></>}
      <h3>{t('solution')}</h3>
      <RichText text={text.solution} {...filling} />
    </section>
  )
}
