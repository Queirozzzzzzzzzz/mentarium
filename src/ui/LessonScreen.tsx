import { Suspense, use, useEffect, useState } from 'react'
import type { Student } from '../app/student.ts'
import { Button, Panel } from '../design/index.ts'
import type { Concept } from '../knowledge/content.ts'
import { useLanguage } from './language.tsx'
import { prepare } from './lessons.ts'
import { OutsideLink, ReportLink, SearchWords } from './links.tsx'
import { PlaceScreen, Section } from './PlaceScreen.tsx'
import { Rescue } from './Rescue.tsx'
import { LessonContext, RichLine, RichSteps, RichText } from './RichText.tsx'
import { useAttention } from './useAttention.ts'

/**
 * Everything a topic holds, opened by choice. It shows none of its questions, so that they can still tell what the student knows.
 * The time here is noted apart, and never counts toward the time of the day.
 */
export function LessonScreen({ student, concept, onOpen, onClose }: { student: Student; concept: string; onOpen: (concept: string) => void; onClose: () => void }) {
  const { t, locale } = useLanguage()
  useAttention(student)
  useEffect(() => {
    window.scrollTo(0, 0)
    student.openLesson(concept)
    return () => { void student.closeLesson() }
  }, [student, concept])
  return (
    <PlaceScreen title={student.content.index.titles[concept]![locale]} back={t('back')} onClose={onClose}>
      <Rescue>
        <Suspense fallback={<Panel className="section"><p>{t('loading')}</p></Panel>}><Lesson student={student} id={concept} onOpen={onOpen} /></Suspense>
      </Rescue>
    </PlaceScreen>
  )
}

function Lesson({ student, id, onOpen }: { student: Student; id: string; onOpen: (concept: string) => void }) {
  const { t, locale } = useLanguage()
  const { concept, sources, formula } = use(prepare(student.content, id)), text = concept.text[locale]
  const { graph, index: { titles, version } } = student.content, needs = graph.get(id)!.prerequisites
  const named = (name: string, level: Concept['explanations'][number]['level']) => (level === undefined ? name : `${name} · ${t(`level-${level}`)}`)
  const theory = (kinds: readonly string[]) => concept.explanations.filter(({ kind }) => kinds.includes(kind)).map(({ id: part, kind, level }) => (
    <Section key={part} title={named(t(`kind-${kind}`), level)}><div className="lesson__text"><RichText text={text.explanations[part]!} /></div></Section>
  ))
  return (
    <LessonContext value={{ formula, concept }}>
      <Section title={t('lessonGoals')} note={t('lessonNote')}>
        <ul className="text__list">{concept.objectives.map((objective) => <li key={objective}><RichLine text={text.objectives[objective]!} /></li>)}</ul>
        {needs.length > 0 && <div className="lesson__needs"><p>{t('lessonNeeds')}</p>{needs.map((needed) => <Button key={needed.id} onClick={() => { onOpen(needed.id) }}>{titles[needed.id]![locale]}</Button>)}</div>}
      </Section>
      {theory(['intuition', 'precise'])}
      {concept.examples.map(({ id: part, level }) => <Section key={part} title={named(t('example'), level)}><Example {...text.examples[part]!} /></Section>)}
      {concept.misconceptions.length > 0 && (
        <Section title={t('mistakes')}>
          <ul className="mistakes">{concept.misconceptions.map(({ id: part }) => <li key={part}><Mistake entry={text.misconceptions[part]!} /></li>)}</ul>
        </Section>
      )}
      {theory(['alternative'])}
      {text.search && <Section title={t('searchTitle')}><SearchWords search={text.search} /></Section>}
      <Section title={t('lessonAbout')}>
        <p data-status={concept.status}>{t(concept.status === 'human_reviewed' ? 'status-human' : 'status-ai')}</p>
        <p>{t('lessonSources')}</p>
        <ul className="text__list">{concept.sources.map((source) => { const { title, author, url } = sources[source]!; return <li key={source}><OutsideLink href={url}>{author}, <cite>{title}</cite></OutsideLink></li> })}</ul>
        <ReportLink title={text.title} concept={id} version={version} />
      </Section>
    </LessonContext>
  )
}

/** What the mistake is and, since format 1.1, how to avoid it. */
export function Mistake({ entry }: { entry: Concept['text']['pt-BR']['misconceptions'][string] }) {
  if (typeof entry === 'string') return <p><RichLine text={entry} /></p>
  return <><p><strong><RichLine text={entry.mistake} /></strong></p><RichText text={entry.fix} /></>
}

/** Trying before looking teaches more than reading, so the steps wait. */
function Example({ prompt, steps }: { prompt: string; steps: string[] }) {
  const { t } = useLanguage()
  const [shown, setShown] = useState(0)
  return (
    <div className="lesson__text">
      <RichText text={prompt} />
      {shown === 0 && <p className="lesson__try">{t('tryFirst')}</p>}
      <div aria-live="polite">{shown > 0 && <RichSteps steps={steps.slice(0, shown)} />}</div>
      {shown < steps.length && (
        <div className="lesson__steps">
          <Button onClick={() => { setShown(shown + 1) }}>{t(shown === 0 ? 'firstStep' : 'nextStep')}</Button>
          <Button onClick={() => { setShown(steps.length) }}>{t('allSteps')}</Button>
        </div>
      )}
    </div>
  )
}
