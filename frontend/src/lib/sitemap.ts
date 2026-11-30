import { env } from '#/env'
import { alternateLinks, localizedUrl } from '#/lib/i18n'
import { locales } from '#/paraglide/runtime'

/**
 * The logic of `sitemap.xml` and `robots.txt` (`frontend.md` §9.7). The server routes
 * (`routes/sitemap[.]xml.ts`, `routes/robots[.]txt.ts`) only say what goes in and return what
 * is assembled here. Which pages exist is the project's: its `sitemap[.]xml.ts` (an extension
 * point, DECISIONS.md #950) lists its sources and hands them to `sitemapResponse`, which owns the
 * XML, the per-source failure and the cache.
 * _doc-lib/tanstack-start.md#guide/server-routes,
 * https://tanstack.com/start/latest/docs/framework/react/guide/server-routes.
 */

/** An indexable page: the path without language prefix and the data's `updatedAt`. */
export type SitemapEntry = Readonly<{
  pathname: string
  lastModified?: string | null
  /** 0 to 1, a hint to the crawler: the home 1, the lists 0.8, the details 0.6. */
  priority?: number
}>

/**
 * One group of pages: the static list, or the records of one API resource. Called only when the
 * site is indexable, so staging never fetches for a file nobody reads.
 */
export type SitemapSource = () =>
  ReadonlyArray<SitemapEntry> | Promise<ReadonlyArray<SitemapEntry>>

/** `sitemap.xml` and `robots.txt` are public and change with the data: one hour at the edge. */
export const SEO_CACHE_CONTROL = 'public, max-age=3600'

/**
 * With one source down the file still goes out, without its pages, and the cache drops to one
 * minute so the next crawler does not keep an incomplete sitemap for an hour.
 */
export const SEO_DEGRADED_CACHE_CONTROL = 'public, max-age=60'

const ESCAPES: Readonly<Record<string, string>> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
}

function escapeXml(value: string): string {
  return value.replaceAll(/[&<>"']/g, (char) => ESCAPES[char] ?? char)
}

/** The reciprocal `xhtml:link`s of the three versions, plus the `x-default` (pt-BR). */
function alternates(pathname: string): string {
  return alternateLinks(pathname)
    .map(
      (link) =>
        `<xhtml:link rel="alternate" hreflang="${link.hrefLang}" href="${escapeXml(link.href)}"/>`,
    )
    .join('')
}

/** One entry per language, each with its siblings' `hreflang`. */
function urls(entry: SitemapEntry): Array<string> {
  return locales.map((locale) => {
    let lastmod = ''
    if (entry.lastModified) {
      lastmod = `<lastmod>${escapeXml(entry.lastModified)}</lastmod>`
    }

    let priority = ''
    if (entry.priority !== undefined) {
      priority = `<priority>${entry.priority.toFixed(1)}</priority>`
    }

    return `<url><loc>${escapeXml(localizedUrl(entry.pathname, locale))}</loc>${lastmod}${priority}${alternates(entry.pathname)}</url>`
  })
}

/**
 * Whether the entry stays on this site. `new URL(pathname, base)` takes the host of an absolute
 * (`https://other.example/x`) or protocol-relative (`//other/y`) value, so a slug or a path from
 * the API could put another site's address in our sitemap; such an entry is dropped.
 */
function isOwnPage(entry: SitemapEntry): boolean {
  const site = new URL(env.VITE_SITE_URL).origin

  return new URL(entry.pathname, env.VITE_SITE_URL).origin === site
}

/** The `sitemap.xml`: canonical and indexable URLs only, one entry per language. */
export function sitemapXml(entries: ReadonlyArray<SitemapEntry>): string {
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...entries.filter(isOwnPage).flatMap(urls),
    '</urlset>',
  ].join('\n')
}

type SitemapResponseInput = Readonly<{
  /** Only production lists pages; the rest answers an empty `urlset`, like `Disallow: /`. */
  indexable: boolean
  sources: ReadonlyArray<SitemapSource>
}>

/**
 * The whole `sitemap.xml` response: each source in its own `try` (`frontend.md` §9.7), so one
 * resource's API being down removes only its pages and shortens the cache; the crawler never
 * sees an error page in place of the file.
 */
export async function sitemapResponse({
  indexable,
  sources,
}: SitemapResponseInput): Promise<Response> {
  const entries: Array<SitemapEntry> = []
  let cacheControl = SEO_CACHE_CONTROL

  if (indexable) {
    const results = await Promise.allSettled(
      sources.map(async (source) => source()),
    )

    for (const result of results) {
      if (result.status === 'fulfilled') entries.push(...result.value)
      else cacheControl = SEO_DEGRADED_CACHE_CONTROL
    }
  }

  return new Response(sitemapXml(entries), {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': cacheControl,
    },
  })
}

type RobotsInput = Readonly<{
  /** Only production is indexable: the rest answers `Disallow: /`. */
  indexable: boolean
}>

/** The `robots.txt`: the sitemap's absolute URL depends on the environment, which is why it is a route. */
export function robotsTxt({ indexable }: RobotsInput): string {
  if (!indexable) return 'User-agent: *\nDisallow: /\n'

  return `User-agent: *\nDisallow:\n\nSitemap: ${env.VITE_SITE_URL}/sitemap.xml\n`
}
