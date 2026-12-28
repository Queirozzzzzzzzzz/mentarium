import { describe, expect, test } from 'vitest'
import { createTranslator, defineTranslation, detectLocale, formatReais, parseNumber } from '../../src/i18n/index.ts'
import { enUS } from '../../src/ui/messages/en-US.ts'
import { ptBR } from '../../src/ui/messages/pt-BR.ts'

describe('language detection', () => {
  test.each([
    [['pt-BR'], 'pt-BR'], [['pt-PT'], 'pt-BR'], [['pt'], 'pt-BR'], [['en-GB'], 'en-US'],
    [['fr-FR', 'pt-BR'], 'pt-BR'], [['es-AR'], 'en-US'], [['ja', 'de'], 'en-US'], [[], 'en-US'],
  ])('%j gives %s', (preferred, expected) => expect(detectLocale(preferred)).toBe(expected))
})

describe('number entry', () => {
  test('the same text means different numbers in each language', () => {
    expect(parseNumber('1,500', 'pt-BR')).toBe(1.5)
    expect(parseNumber('1,500', 'en-US')).toBe(1500)
  })
  test.each([
    ['162', 'pt-BR', 162], ['1.234,5', 'pt-BR', 1234.5], ['1,234.5', 'en-US', 1234.5], [' −3,2 ', 'pt-BR', -3.2], [',5', 'pt-BR', 0.5],
    ['1.50', 'pt-BR', null], ['1,50', 'en-US', null], ['', 'en-US', null], ['-', 'en-US', null], ['12abc', 'en-US', null], ['1.2.3', 'pt-BR', null],
  ] as const)('%j in %s is %s', (input, locale, expected) => expect(parseNumber(input, locale)).toBe(expected))
  test('the currency stays Brazilian', () => {
    expect(formatReais(1234.5, 'pt-BR').replace(/\s/g, ' ')).toBe('R$ 1.234,50')
    expect(formatReais(1234.5, 'en-US')).toBe('R$1,234.50')
  })
})

describe('messages', () => {
  const pt = createTranslator<typeof enUS>(ptBR, 'pt-BR')
  test('plurals and placeholders', () => {
    expect(pt('summaryMinutes', { count: 1 })).toBe('1 minuto')
    expect(pt('summaryMinutes', { count: 5 })).toBe('5 minutos')
    expect(pt('timeToday', { minutes: 12, limit: 60 })).toBe('12 de 60 minutos hoje')
  })
  test('no message is empty', () => {
    for (const catalog of [enUS, ptBR]) for (const message of Object.values(catalog)) for (const text of typeof message === 'string' ? [message] : [message.one, message.other]) expect(text.trim()).not.toBe('')
  })
  test('incomplete translations are type errors', () => {
    // Checked by `npm run typecheck`: an unused @ts-expect-error fails it.
    type Reference = { hello: 'Hello {name}'; bye: 'Bye' }
    const define = defineTranslation<Reference>()
    define({ hello: 'Olá {name}', bye: 'Tchau' })
    // @ts-expect-error missing key
    define({ hello: 'Olá {name}' })
    // @ts-expect-error wrong placeholder
    define({ hello: 'Olá {nome}', bye: 'Tchau' })
    // @ts-expect-error unknown key
    define({ hello: 'Olá {name}', bye: 'Tchau', extra: 'x' })
  })
})
