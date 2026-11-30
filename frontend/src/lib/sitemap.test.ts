import { describe, expect, it } from 'vitest'

import { env } from '#/env'

import {
  SEO_CACHE_CONTROL,
  SEO_DEGRADED_CACHE_CONTROL,
  robotsTxt,
  sitemapResponse,
  sitemapXml,
} from './sitemap'

describe('sitemapXml', () => {
  const xml = sitemapXml([
    { pathname: '/about' },
    { pathname: '/items/abc', lastModified: '2026-10-01T10:00:00Z' },
  ])

  it('when given two pages, writes one url per language for each', () => {
    expect(xml.match(/<url>/g)).toHaveLength(6)
  })

  it('when writing the loc, prefixes every language, pt-BR included', () => {
    expect(xml).toContain(`<loc>${env.VITE_SITE_URL}/pt-br/about</loc>`)
    expect(xml).toContain(`<loc>${env.VITE_SITE_URL}/es/about</loc>`)
    expect(xml).toContain(`<loc>${env.VITE_SITE_URL}/en/about</loc>`)
  })

  it('when writing a url, links the sibling hreflangs and x-default', () => {
    expect(xml).toContain(`hreflang="es" href="${env.VITE_SITE_URL}/es/about"`)
    expect(xml).toContain(
      `hreflang="x-default" href="${env.VITE_SITE_URL}/pt-br/about"`,
    )
  })

  it('when an entry has priority, writes it after lastmod; the others have none', () => {
    const withPriority = sitemapXml([
      { pathname: '/', lastModified: '2026-10-01', priority: 1 },
      { pathname: '/about' },
    ])

    expect(withPriority).toContain(
      '<lastmod>2026-10-01</lastmod><priority>1.0</priority>',
    )
    expect(withPriority.match(/<priority>/g)).toHaveLength(3)
  })

  it('when a pathname would change the host, drops the entry', () => {
    const foreign = sitemapXml([
      { pathname: 'https://evil.example/x' },
      { pathname: '//host/y' },
      { pathname: '/about' },
    ])

    expect(foreign.match(/<url>/g)).toHaveLength(3)
    expect(foreign).not.toContain('evil.example')
    expect(foreign).not.toContain('//host/')
  })

  it('when only one page has updatedAt, writes lastmod only for it', () => {
    expect(xml.match(/<lastmod>/g)).toHaveLength(3)
  })
})

describe('sitemapResponse', () => {
  const home = () => [{ pathname: '/' }]

  it('when indexable, lists every source as XML with the public cache', async () => {
    const response = await sitemapResponse({
      indexable: true,
      sources: [home, async () => [{ pathname: '/items/abc' }]],
    })
    const body = await response.text()

    expect(response.headers.get('Content-Type')).toBe(
      'application/xml; charset=utf-8',
    )
    expect(response.headers.get('Cache-Control')).toBe(SEO_CACHE_CONTROL)
    expect(body.match(/<url>/g)).toHaveLength(6)
  })

  it('when one source fails, keeps the others and shortens the cache', async () => {
    const response = await sitemapResponse({
      indexable: true,
      sources: [
        home,
        () => Promise.reject(new Error('api down')),
        () => {
          throw new Error('sync failure')
        },
      ],
    })
    const body = await response.text()

    expect(response.status).toBe(200)
    expect(response.headers.get('Cache-Control')).toBe(
      SEO_DEGRADED_CACHE_CONTROL,
    )
    expect(body.match(/<url>/g)).toHaveLength(3)
  })

  it('when not indexable, answers an empty urlset without calling any source', async () => {
    let called = false
    const response = await sitemapResponse({
      indexable: false,
      sources: [
        () => {
          called = true
          return []
        },
      ],
    })

    expect(called).toBe(false)
    expect(await response.text()).not.toContain('<url>')
  })
})

describe('robotsTxt', () => {
  it('when indexable, allows everything and points at the absolute sitemap', () => {
    const text = robotsTxt({ indexable: true })

    expect(text).toContain('Disallow:\n')
    expect(text).toContain(`Sitemap: ${env.VITE_SITE_URL}/sitemap.xml`)
  })

  it('when not indexable, forbids everything', () => {
    expect(robotsTxt({ indexable: false })).toBe('User-agent: *\nDisallow: /\n')
  })
})
