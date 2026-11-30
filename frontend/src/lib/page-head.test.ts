import { describe, expect, it } from 'vitest'

import { env } from '#/env'
import { THEME_COLOR } from '#/lib/theme-color'
import { m } from '#/paraglide/messages'

import {
  breadcrumbJsonLd,
  isNotFoundHead,
  jsonLd,
  noindexMeta,
  organizationJsonLd,
  pageHead,
  sportsEventJsonLd,
  themeColorMeta,
} from './page-head'

describe('isNotFoundHead', () => {
  it('is true when a route threw `notFound()` or the root draws the unknown address', () => {
    expect(
      isNotFoundHead([{ status: 'success' }, { status: 'notFound' }]),
    ).toBe(true)
    expect(isNotFoundHead([{ status: 'success', _notFound: true }])).toBe(true)
  })

  it('is false for a page that loaded, and when there is nothing to read', () => {
    expect(isNotFoundHead([{ status: 'success' }, { status: 'pending' }])).toBe(
      false,
    )
    expect(isNotFoundHead([])).toBe(false)
  })
})

describe('pageHead on a not found', () => {
  const head = pageHead({
    title: 'Notícia',
    pathname: '/news/does-not-exist',
    structuredData: ['{}'],
    matches: [{ status: 'success' }, { status: 'notFound' }],
  })

  it('has no canonical, no hreflang and no og:url: the address does not exist', () => {
    expect(head.links).toEqual([])
    expect(
      head.meta.some(
        (item) => 'property' in item && item.property === 'og:url',
      ),
    ).toBe(false)
  })

  it('stays out of the index', () => {
    expect(head.meta).toContainEqual({
      name: 'robots',
      content: 'noindex, nofollow',
    })
  })

  it('names the screen that is shown, not the route that was asked', () => {
    expect(head.meta).toContainEqual({
      title: `${m.kit_not_found_title()} | ${m.site_title()}`,
    })
    expect(head.scripts).toEqual([])
  })

  it('with the matches of a page that exists, nothing changes', () => {
    const found = pageHead({
      title: 'Notícia',
      pathname: '/news/a',
      matches: [{ status: 'success' }],
    })

    expect(found).toEqual(pageHead({ title: 'Notícia', pathname: '/news/a' }))
  })
})

describe('pageHead', () => {
  const head = pageHead({ title: 'Jogos', pathname: '/matches' })

  it('puts the site suffix on the title', () => {
    expect(head.meta).toContainEqual({
      title: `Jogos | ${m.site_title()}`,
    })
  })

  it('without a title, uses only the site name', () => {
    const bare = pageHead({ pathname: '/' })

    expect(bare.meta).toContainEqual({ title: m.site_title() })
  })

  it('declares the canonical and the reciprocal hreflang of the three versions', () => {
    expect(head.links).toContainEqual({
      rel: 'canonical',
      href: `${env.VITE_SITE_URL}/pt-br/matches`,
    })

    for (const hrefLang of ['pt-BR', 'es', 'en', 'x-default']) {
      expect(head.links.some((link) => link.hrefLang === hrefLang)).toBe(true)
    }
  })

  it('makes x-default point at the pt-BR version', () => {
    const fallback = head.links.find((link) => link.hrefLang === 'x-default')

    expect(fallback?.href).toBe(`${env.VITE_SITE_URL}/pt-br/matches`)
  })

  it('carries the Open Graph', () => {
    const properties = head.meta.flatMap((item) => {
      if ('property' in item) return [item.property]

      return []
    })

    expect(properties).toEqual(
      expect.arrayContaining([
        'og:title',
        'og:description',
        'og:image',
        'og:url',
        'og:locale',
      ]),
    )
  })

  it('defaults og:type to website and twitter:card to summary with the logo', () => {
    expect(head.meta).toContainEqual({
      property: 'og:type',
      content: 'website',
    })
    expect(head.meta).toContainEqual({
      name: 'twitter:card',
      content: 'summary',
    })
    expect(head.meta).toContainEqual({
      name: 'twitter:title',
      content: `Jogos | ${m.site_title()}`,
    })
  })

  it('takes the page image and type, absolute against the site URL', () => {
    const article = pageHead({
      pathname: '/news/a',
      type: 'article',
      image: '/files/cover.jpg',
    })

    expect(article.meta).toContainEqual({
      property: 'og:type',
      content: 'article',
    })
    expect(article.meta).toContainEqual({
      property: 'og:image',
      content: `${env.VITE_SITE_URL}/files/cover.jpg`,
    })
    expect(article.meta).toContainEqual({
      name: 'twitter:image',
      content: `${env.VITE_SITE_URL}/files/cover.jpg`,
    })
    expect(article.meta).toContainEqual({
      name: 'twitter:card',
      content: 'summary_large_image',
    })
  })

  it('turns structuredData into an application/ld+json script', () => {
    const withData = pageHead({ pathname: '/x', structuredData: ['{"a":1}'] })

    expect(withData.scripts).toEqual([
      { type: 'application/ld+json', children: '{"a":1}' },
    ])
    expect(head.scripts).toEqual([])
  })

  it('adds robots for noindex, and a normal page does not carry it', () => {
    const hidden = pageHead({ pathname: '/x', noindex: true })

    expect(hidden.meta).toContainEqual({
      name: 'robots',
      content: 'noindex, nofollow',
    })
    expect(JSON.stringify(head.meta)).not.toContain('robots')
  })
})

describe('noindexMeta', () => {
  it('generates robots only when the environment is not indexable', () => {
    expect(noindexMeta(false)).toEqual([
      { name: 'robots', content: 'noindex, nofollow' },
    ])
    expect(noindexMeta(true)).toEqual([])
    expect(noindexMeta(undefined)).toEqual([])
  })
})

describe('themeColorMeta', () => {
  it('is two metas, one per system theme, with the background of each', () => {
    expect(themeColorMeta()).toEqual([
      {
        name: 'theme-color',
        media: '(prefers-color-scheme: light)',
        content: THEME_COLOR.light,
      },
      {
        name: 'theme-color',
        media: '(prefers-color-scheme: dark)',
        content: THEME_COLOR.dark,
      },
    ])
  })

  it('carries a concrete color, never a var(): a meta resolves no custom property', () => {
    for (const each of themeColorMeta())
      expect(each.content).toMatch(/^#[\da-f]{6}$/)
  })
})

describe('jsonLd', () => {
  it('escapes the < so the script tag is not closed from the inside', () => {
    const text = jsonLd({ name: '</script><b>' })

    expect(text).not.toContain('<')
    expect(text).toContain('\\u003c')
  })

  it('organizationJsonLd descreve a Organization do site', () => {
    const data: unknown = JSON.parse(organizationJsonLd())

    expect(data).toMatchObject({
      '@context': 'https://schema.org',
      '@type': 'Organization',
      url: env.VITE_SITE_URL,
    })
  })
})

describe('breadcrumbJsonLd', () => {
  it('numbers the steps and uses each one absolute URL', () => {
    const data: unknown = JSON.parse(
      breadcrumbJsonLd([
        { name: 'Início', pathname: '/' },
        { name: 'Classificação', pathname: '/standings' },
      ]),
    )

    expect(data).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { position: 1, name: 'Início', item: `${env.VITE_SITE_URL}/pt-br` },
        {
          position: 2,
          name: 'Classificação',
          item: `${env.VITE_SITE_URL}/pt-br/standings`,
        },
      ],
    })
  })
})

describe('sportsEventJsonLd', () => {
  const base = {
    name: 'Futsal Sub-15',
    description: 'Chave de futsal',
    sport: 'Futsal',
    pathname: '/standings/1',
    timeZone: 'America/Eirunepe',
  }

  it('uses the earliest match as startDate', () => {
    const data: unknown = JSON.parse(
      sportsEventJsonLd({
        ...base,
        scheduledAt: [
          null,
          '2026-05-02T10:00:00-05:00',
          '2026-05-01T09:00:00-05:00',
        ],
      }),
    )

    expect(data).toMatchObject({
      '@type': 'SportsEvent',
      sport: 'Futsal',
      url: `${env.VITE_SITE_URL}/pt-br/standings/1`,
      startDate: '2026-05-01T09:00:00.000-05:00',
    })
  })

  it('when no match is scheduled, omits startDate', () => {
    const text = sportsEventJsonLd({ ...base, scheduledAt: [null] })

    expect(text).not.toContain('startDate')
  })
})
