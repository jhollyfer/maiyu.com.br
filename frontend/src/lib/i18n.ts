import { DateTime } from 'luxon'
import type { Locale as DayPickerLocale } from 'react-day-picker'
import { enUS, es, ptBR } from 'react-day-picker/locale'

import { env } from '#/env'
import { m } from '#/paraglide/messages'
import { getLocale, locales, localizeUrl } from '#/paraglide/runtime'
import type { Locale, MessagePart } from '#/paraglide/runtime'
import type { LocalizedText } from '@maiyu/shared'

/**
 * The calendar locale per language, for `date-picker`. The `satisfies` demands at
 * typecheck a calendar locale here for any new language in
 * `project.inlang/settings.json`. It comes from `react-day-picker/locale`, the path
 * the `DayPicker` documents for the `locale` prop (base: adacaibs `lib/i18n.ts`).
 */
const DAY_PICKER_LOCALES = {
  'pt-BR': ptBR,
  es,
  en: enUS,
} satisfies Record<Locale, DayPickerLocale>

/** The calendar locale in the request's language. */
export function dayPickerLocale(): DayPickerLocale {
  return DAY_PICKER_LOCALES[getLocale()]
}

/**
 * What depends on the current language and is not a message (`i18n.md` §2): record
 * content in the three languages, number and currency. Interface text is `m.*()`;
 * the enum label is `lib/labels.ts`.
 */

/**
 * The product's time zone. Every dashboard and site date is shown in it, and not in the
 * browser's time zone or UTC: the page renders on SSR, and the same time in
 * two zones diverges at hydration - besides showing 1pm for a 9am match.
 */
// Every system of the house runs in America/Eirunepe, process and database (DECISIONS.md #393).
export const TIME_ZONE = 'America/Eirunepe'

/** The product's currency: the `formatCurrency` of a Brazilian product. */
const CURRENCY = 'BRL'

/** The text in the current language of content that exists in all three. */
export function localized(text: LocalizedText): string {
  return text[getLocale()]
}

/**
 * A number in the current language. Built on each use because the language changes with the URL;
 * `Intl` keeps the data cache internally. Never a hand-built format.
 */
export function formatNumber(
  value: number,
  options?: Intl.NumberFormatOptions,
): string {
  return new Intl.NumberFormat(getLocale(), options).format(value)
}

/**
 * A file size in the current language (B, KB, MB), with one fixed decimal so the
 * upload list aligns. Base: adacaibs `lib/labels.ts`; here because it is a number
 * format by language, not an enum label.
 */
export function formatBytes(bytes: number): string {
  const oneDecimal = { minimumFractionDigits: 1, maximumFractionDigits: 1 }

  if (bytes < 1024) return `${formatNumber(bytes)} B`

  const kb = bytes / 1024
  if (kb < 1024) return `${formatNumber(kb, oneDecimal)} KB`

  return `${formatNumber(kb / 1024, oneDecimal)} MB`
}

/**
 * A rating in the current language, always with one decimal, the way every screen shows it:
 * `4,5` in pt-BR, `4.5` in en (base: simple-hub `lib/i18n.ts`). The scale is the caller's; the
 * stars are `components/common/rating-stars/`.
 */
export function formatRating(value: number): string {
  return formatNumber(value, {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })
}

/** A value in reais in the current language. */
export function formatCurrency(value: number): string {
  return formatNumber(value, { style: 'currency', currency: CURRENCY })
}

/**
 * The API instant on the local clock and in the current language (`frontend.md` §3.5):
 * explicit `setZone` and `setLocale` of the URL's language. The zone defaults to `TIME_ZONE`
 * (#393); a city registered in another zone passes its own (`CityResponse.timeZone`, read from
 * `useCity()`). Never the browser's: SSR and hydration would render different strings.
 */
export function localDateTime(
  value: string,
  timeZone: string = TIME_ZONE,
): DateTime {
  return DateTime.fromISO(value).setZone(timeZone).setLocale(getLocale())
}

/**
 * The current year on the local clock. Read in the route's `loader`, and not in the
 * render: `new Date()` in render diverges between SSR and hydration at the turn of the
 * year (`frontend.md` §3.2).
 */
export function currentLocalYear(timeZone: string = TIME_ZONE): number {
  return DateTime.now().setZone(timeZone).year
}

/** The API date formatted on the local clock and in the current language. */
export function formatLocalDate(
  value: string,
  options: Intl.DateTimeFormatOptions,
  timeZone: string = TIME_ZONE,
): string {
  return localDateTime(value, timeZone).toLocaleString(options)
}

const SECONDS_PER_MINUTE = 60
const MINUTES_PER_HOUR = 60
const HOURS_PER_DAY = 24
const DAYS_PER_WEEK = 7

/**
 * How long ago, short (`agora`, `há 5 min`, `há 3 h`, `há 2 d`); past one week, the day on the
 * local clock. An invalid value becomes `-`.
 *
 * `now` has **no default**: `Date.now()` read in the render says "há 5 min" on the server and
 * "há 6 min" in the browser at the turn of the minute, and React reports #418 once in a while
 * (`frontend.md` §3.2, §9.2). Whoever calls gives the instant: the `loader` returns it with the
 * list (`loader: () => ({ now: Date.now() })` runs once, and its data crosses to the browser), or
 * the screen waits for `useHydrated()` and shows the plain date until then. Base: lowcodejs
 * `lib/i18n.ts`, which defaulted `now` to the clock (`DECISIONS.md` #1212).
 */
export function formatRelativeTime(
  value: string,
  now: number,
  timeZone: string = TIME_ZONE,
): string {
  const date = localDateTime(value, timeZone)
  if (!date.isValid) return '-'

  const seconds = Math.floor((now - date.toMillis()) / 1000)
  if (seconds < SECONDS_PER_MINUTE) return m.kit_relative_now()

  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE)
  if (minutes < MINUTES_PER_HOUR) return m.kit_relative_minutes({ minutes })

  const hours = Math.floor(minutes / MINUTES_PER_HOUR)
  if (hours < HOURS_PER_DAY) return m.kit_relative_hours({ hours })

  const days = Math.floor(hours / HOURS_PER_DAY)
  if (days < DAYS_PER_WEEK) return m.kit_relative_days({ days })

  return date.toLocaleString(DateTime.DATE_SHORT)
}

/**
 * A `YYYY-MM-DD` day from the API (`ResponseRule.date()`, `toISODate()`) in the current language,
 * short and without time. Read as a calendar day in `TIME_ZONE`, never converted: a day has no
 * instant, so moving it between zones would shift it ("17/05/2024" in pt-BR).
 */
export function formatApiDay(value: string): string {
  return apiDay(value).toLocaleString(DateTime.DATE_SHORT)
}

/**
 * The same API day written out ("14 de março de 2026"), for a storefront, where a date is read as
 * part of a sentence and not scanned in a table.
 */
export function formatApiDayLong(value: string): string {
  return apiDay(value).toLocaleString(DateTime.DATE_FULL)
}

export type ApiDayParts = Readonly<{
  day: string
  month: string
  year: string
}>

/**
 * The API day split in the three pieces an agenda sets in different sizes: the number, the month
 * abbreviated (without the trailing dot some languages add) and the year.
 */
export function apiDayParts(value: string): ApiDayParts {
  const date = apiDay(value)

  return {
    day: date.toFormat('d'),
    month: date.toFormat('LLL').replace(/\.$/, ''),
    year: date.toFormat('yyyy'),
  }
}

/** A `YYYY-MM-DD` read as a calendar day in `TIME_ZONE`, in the current language. */
function apiDay(value: string): DateTime {
  return DateTime.fromISO(value, { zone: TIME_ZONE }).setLocale(getLocale())
}

/** `2026-12-14T08:30` on the local clock to ISO in UTC. */
export function localInputToIso(
  value: string,
  timeZone: string = TIME_ZONE,
): string {
  return DateTime.fromISO(value, { zone: timeZone }).toUTC().toISO() ?? ''
}

/**
 * The plain text of a stretch of `m.x.parts()` (`_doc-lib/paraglide.md#/markup`): the markup
 * parts carry no text of their own, so only the `text` parts count.
 */
export function partsText(parts: MessagePart[]): string {
  let result = ''
  for (const part of parts) {
    if (part.type === 'text') result += part.value
  }
  return result
}

/** The `og:locale` of each house language (`language_TERRITORY`). */
const OG_LOCALES = {
  'pt-BR': 'pt_BR',
  es: 'es_ES',
  en: 'en_US',
} satisfies Record<Locale, string>

/** The `og:locale` of `locale`, the request's language when absent. */
export function ogLocale(locale: Locale = getLocale()): string {
  return OG_LOCALES[locale]
}

/** The page's absolute URL in the requested language (`localizeUrl` returns `URL`). */
export function localizedUrl(pathname: string, locale: Locale): string {
  const url = localizeUrl(new URL(pathname, env.VITE_SITE_URL), { locale })
  // `/es/` and `/es` are the same address, and the site answers in the form without a slash.
  if (url.pathname.length > 1 && url.pathname.endsWith('/'))
    url.pathname = url.pathname.slice(0, -1)

  return url.href
}

/** A reciprocal alternate of a page: the `hreflang` and the absolute URL. */
export type AlternateLink = Readonly<{ hrefLang: string; href: string }>

/**
 * The `hreflang` set of a page: one per language plus the `x-default` (the `pt-BR` one). Head
 * `links` and sitemap `xhtml:link` come from here, so the two never diverge
 * (`frontend.md` §9.7; _doc-lib/paraglide.md#/runtime, `localizeUrl`).
 */
export function alternateLinks(pathname: string): Array<AlternateLink> {
  return [
    ...locales.map((locale) => ({
      hrefLang: locale,
      href: localizedUrl(pathname, locale),
    })),
    { hrefLang: 'x-default', href: localizedUrl(pathname, 'pt-BR') },
  ]
}
