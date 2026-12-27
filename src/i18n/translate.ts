import type { Locale } from './locale.ts'

export type PluralMessage = { one: string; other: string }
export type Message = string | PluralMessage
export type Catalog = Record<string, Message>

type Placeholders<T extends string> = T extends `${string}{${infer Name}}${infer Rest}` ? Name | Placeholders<Rest> : never
type NamesIn<M> = M extends string ? Placeholders<M> : M extends PluralMessage ? Placeholders<M['one'] | M['other']> | 'count' : never
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false

/**
 * The shape a translation must have. A missing key, or a placeholder that
 * differs from the reference catalog, is a type error.
 */
export type TranslationOf<Reference extends Catalog, T extends Catalog> = {
  [K in keyof Reference]: K extends keyof T
    ? Same<NamesIn<Reference[K]>, NamesIn<T[K]>> extends true
      ? T[K]
      : { placeholdersMustMatch: NamesIn<Reference[K]> }
    : Message
}

export function defineTranslation<Reference extends Catalog>() {
  return <const T extends Catalog>(catalog: T & TranslationOf<Reference, T> & Record<Exclude<keyof T, keyof Reference>, never>): T => catalog
}

type Values = Record<string, string | number>
type Params<M> = [NamesIn<M>] extends [never] ? [] : [values: Record<NamesIn<M> & string, string | number>]
export type Translate<Reference extends Catalog> = <K extends keyof Reference & string>(key: K, ...values: Params<Reference[K]>) => string

export function createTranslator<Reference extends Catalog>(catalog: Record<keyof Reference, Message>, locale: Locale): Translate<Reference> {
  const plural = new Intl.PluralRules(locale)
  const number = new Intl.NumberFormat(locale)
  return (key, ...rest) => {
    const values: Values = rest[0] ?? {}
    const message = catalog[key]
    const text = typeof message === 'string' ? message : message[plural.select(Number(values['count'])) === 'one' ? 'one' : 'other']
    return text.replace(/\{(\w+)\}/g, (_, name: string) => {
      const value = values[name]
      return typeof value === 'number' ? number.format(value) : String(value)
    })
  }
}
