import { Component, type ReactNode } from 'react'
import { Button, Panel } from '../design/index.ts'
import { useLanguage } from './language.tsx'

/** Shown when something could not be loaded or started. */
export function Broken({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage()
  return (
    <Panel className="message">
      <h1 className="message__title">{t('brokenTitle')}</h1>
      <p>{t('brokenNote')}</p>
      <div className="message__actions"><Button primary onClick={onRetry}>{t('tryAgain')}</Button></div>
    </Panel>
  )
}

/** Keeps an error in one part of the screen, and lets the student try again. */
export class Rescue extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  override render() { return this.state.failed ? <Broken onRetry={() => { this.setState({ failed: false }) }} /> : this.props.children }
}
