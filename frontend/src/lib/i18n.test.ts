import { afterEach, describe, expect, it } from 'vitest'

import { env } from '#/env'
import { m } from '#/paraglide/messages'
import { overwriteGetLocale } from '#/paraglide/runtime'

import {
  apiDayParts,
  formatApiDay,
  formatApiDayLong,
  formatCurrency,
  formatNumber,
  formatRating,
  formatRelativeTime,
  alternateLinks,
  localDateTime,
  localInputToIso,
  localizedUrl,
  localized,
  ogLocale,
  TIME_ZONE,
} from './i18n'

afterEach(() => {
  overwriteGetLocale(() => 'pt-BR')
})

const TEXT = { 'pt-BR': 'Olá', es: 'Hola', en: 'Hello' }

describe('localized', () => {
  it('reads the text of the current language', () => {
    overwriteGetLocale(() => 'es')
    expect(localized(TEXT)).toBe('Hola')

    overwriteGetLocale(() => 'en')
    expect(localized(TEXT)).toBe('Hello')
  })
})

describe('formatNumber', () => {
  it('segue o separador do idioma', () => {
    overwriteGetLocale(() => 'pt-BR')
    expect(formatNumber(1234.5)).toBe('1.234,5')

    overwriteGetLocale(() => 'en')
    expect(formatNumber(1234.5)).toBe('1,234.5')
  })
})

describe('formatRating', () => {
  it('keeps one decimal in the separator of the language', () => {
    overwriteGetLocale(() => 'pt-BR')
    expect(formatRating(4)).toBe('4,0')
    expect(formatRating(4.56)).toBe('4,6')

    overwriteGetLocale(() => 'en')
    expect(formatRating(4.5)).toBe('4.5')
  })
})

describe('formatCurrency', () => {
  it('writes in reais', () => {
    overwriteGetLocale(() => 'pt-BR')
    expect(formatCurrency(10)).toContain('R$')
  })
})

describe('the city clock', () => {
  it('shows the instant on the zone it receives, not on a fixed one', () => {
    const instant = '2026-05-01T14:00:00.000Z'

    expect(localDateTime(instant, 'America/Eirunepe').hour).toBe(9)
    expect(localDateTime(instant, 'America/Manaus').hour).toBe(10)
  })

  it('reads a form time on the city clock', () => {
    expect(localInputToIso('2026-05-01T09:00', 'America/Eirunepe')).toBe(
      '2026-05-01T14:00:00.000Z',
    )
  })

  it('formats an API day without time and without shifting the day', () => {
    expect(formatApiDay('2024-05-17')).toBe('17/05/2024')
  })

  it('defaults to TIME_ZONE, the western Amazonas zone (UTC-5, #393)', () => {
    expect(TIME_ZONE).toBe('America/Eirunepe')
    expect(localDateTime('2026-05-01T14:00:00.000Z').hour).toBe(9)
  })
})

describe('formatRelativeTime', () => {
  const NOW = Date.parse('2026-05-20T15:00:00.000Z')
  const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString()

  it('counts from the `now` it receives, never from the clock', () => {
    expect(formatRelativeTime(ago(0), NOW)).toBe(m.kit_relative_now())
    expect(formatRelativeTime(ago(59), NOW)).toBe(m.kit_relative_now())
    expect(formatRelativeTime(ago(60), NOW)).toBe(
      m.kit_relative_minutes({ minutes: 1 }),
    )
    expect(formatRelativeTime(ago(59 * 60 + 59), NOW)).toBe(
      m.kit_relative_minutes({ minutes: 59 }),
    )
    expect(formatRelativeTime(ago(3 * 3600), NOW)).toBe(
      m.kit_relative_hours({ hours: 3 }),
    )
    expect(formatRelativeTime(ago(6 * 86_400), NOW)).toBe(
      m.kit_relative_days({ days: 6 }),
    )
  })

  it('the same value and the same `now` give the same text on both sides of the hydration', () => {
    const value = ago(5 * 60)

    expect(formatRelativeTime(value, NOW)).toBe(formatRelativeTime(value, NOW))
    expect(formatRelativeTime(value, NOW + 60_000)).toBe(
      m.kit_relative_minutes({ minutes: 6 }),
    )
  })

  it('past one week, the day on the product clock', () => {
    expect(formatRelativeTime('2026-05-01T02:00:00.000Z', NOW)).toBe(
      '30/04/2026',
    )
    expect(
      formatRelativeTime('2026-05-01T02:00:00.000Z', NOW, 'America/Sao_Paulo'),
    ).toBe('30/04/2026')
    expect(formatRelativeTime('2026-05-01T02:00:00.000Z', NOW, 'UTC')).toBe(
      '01/05/2026',
    )
  })

  it('a moment still to come reads as now, and an invalid value as a dash', () => {
    expect(formatRelativeTime(ago(-120), NOW)).toBe(m.kit_relative_now())
    expect(formatRelativeTime('não é data', NOW)).toBe('-')
  })
})

describe('ogLocale', () => {
  it('gives the og:locale (language_TERRITORY) of each house language', () => {
    expect(ogLocale('pt-BR')).toBe('pt_BR')
    expect(ogLocale('es')).toBe('es_ES')
    expect(ogLocale('en')).toBe('en_US')
  })

  it('reads the current language when none is given', () => {
    overwriteGetLocale(() => 'es')

    expect(ogLocale()).toBe('es_ES')
  })
})

describe('localizedUrl', () => {
  it('prefixes every language, pt-BR included (DECISIONS.md #384)', () => {
    expect(localizedUrl('/matches', 'pt-BR')).toBe(
      `${env.VITE_SITE_URL}/pt-br/matches`,
    )
    expect(localizedUrl('/matches', 'es')).toBe(
      `${env.VITE_SITE_URL}/es/matches`,
    )
  })

  it('strips the trailing slash, except at the root', () => {
    expect(localizedUrl('/', 'es')).toBe(`${env.VITE_SITE_URL}/es`)
  })
})

describe('alternateLinks', () => {
  const links = alternateLinks('/matches')

  it('lists the three languages and the x-default that points at pt-BR', () => {
    expect(links.map((link) => link.hrefLang)).toEqual([
      'pt-BR',
      'es',
      'en',
      'x-default',
    ])
    expect(links.at(-1)?.href).toBe(`${env.VITE_SITE_URL}/pt-br/matches`)
  })

  it('is reciprocal: each href is the page in that language', () => {
    expect(links.find((link) => link.hrefLang === 'en')?.href).toBe(
      `${env.VITE_SITE_URL}/en/matches`,
    )
  })
})

describe('the API day, written out and in parts', () => {
  it.each([
    ['pt-BR', '14 de março de 2026', 'mar'],
    ['es', '14 de marzo de 2026', 'mar'],
    ['en', 'March 14, 2026', 'Mar'],
  ] as const)(
    'in %s, it writes the day and splits it',
    (locale, long, month) => {
      overwriteGetLocale(() => locale)

      expect(formatApiDayLong('2026-03-14')).toBe(long)
      expect(apiDayParts('2026-03-14')).toEqual({
        day: '14',
        month,
        year: '2026',
      })
    },
  )
})
