import { createContext, use, type ReactNode } from 'react'
import { createTranslator, type Locale, type Translate } from '../i18n/index.ts'
import { enUS } from './messages/en-US.ts'
import { ptBR } from './messages/pt-BR.ts'

const translators: Record<Locale, Translate<typeof enUS>> = {
  'en-US': createTranslator<typeof enUS>(enUS, 'en-US'),
  'pt-BR': createTranslator<typeof enUS>(ptBR, 'pt-BR'),
}

/** For text needed before there is a screen. */
export const translatorFor = (locale: Locale) => translators[locale]

const LocaleContext = createContext<Locale>('en-US')

export function LanguageProvider({ locale, children }: { locale: Locale; children: ReactNode }) {
  return <LocaleContext value={locale}>{children}</LocaleContext>
}

export function useLanguage() {
  const locale = use(LocaleContext)
  return { locale, t: translators[locale] }
}
