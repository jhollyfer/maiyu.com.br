import { env } from '#/env'
import {
  alternateLinks,
  localDateTime,
  localizedUrl,
  ogLocale,
} from '#/lib/i18n'
import { THEME_COLOR } from '#/lib/theme-color'
import { m } from '#/paraglide/messages'
import { getLocale } from '#/paraglide/runtime'

/** The link card image and the logo: the files `scripts/generate-icons.mjs` writes to `public/`. */
const OG_IMAGE = new URL('/og-image.png', env.VITE_SITE_URL).href
const LOGO = new URL('/icon-512.png', env.VITE_SITE_URL).href

type PageHeadInput = Readonly<{
  /** The page's subject; the site suffix is added here. When absent, only the site name applies. */
  title?: string
  /** When absent, the site description applies. */
  description?: string
  /** The path without language prefix and without query, as the router sees it (`/matches`). */
  pathname: string
  /** The link card image of this page: a path or an absolute URL. The brand logo when absent. */
  image?: string
  /** The `og:type`: `article` for a news item or post, `website` (default) for the rest. */
  type?: 'website' | 'article'
  /** A page outside the search engines' index (404). */
  noindex?: boolean
  /** JSON-LD blocks already serialized by `jsonLd()` (`BreadcrumbList`, domain type). */
  structuredData?: ReadonlyArray<string>
  /**
   * The `matches` the route's `head` receives. With them the head knows when the navigation landed on
   * a "not found" (`isNotFoundHead`) and answers for the screen that is shown.
   */
  matches?: ReadonlyArray<HeadMatch>
}>

/** What the head reads of a match: only whether it ended in "not found". */
type HeadMatch = Readonly<{ status?: string; _notFound?: boolean }>

/**
 * Did the navigation land on a "not found"? The router marks the route that threw `notFound()`
 * with `status: 'notFound'`, and the root with `_notFound` when it is the one drawing the screen
 * (an address that matches no route); both fields are in `RouteMatch` of the installed
 * `@tanstack/router-core` (`Matches.d.ts`). The `head` of the route still runs there, and without
 * this it would declare a canonical for an address that does not exist
 * (_doc-lib/tanstack-router.md#guide/not-found-errors,
 * https://raw.githubusercontent.com/TanStack/router/main/docs/router/guide/not-found-errors.md;
 * base: lowcodejs `lib/page-head.ts`; `frontend.md` §5, `DECISIONS.md` #1214).
 */
export function isNotFoundHead(matches: ReadonlyArray<HeadMatch>): boolean {
  return matches.some(
    (match) => match.status === 'notFound' || match._notFound === true,
  )
}

/** A step of the structured trail: the translated name and the path without language. */
export type BreadcrumbItem = Readonly<{ name: string; pathname: string }>

/** A bracket's sports event, from what the route already loaded. */
export type SportsEventInput = Readonly<{
  name: string
  description: string
  sport: string
  pathname: string
  /** Each match's time, ISO 8601; the earliest becomes `startDate`, and without any the field is omitted. */
  scheduledAt: ReadonlyArray<string | null>
  /** The city's IANA zone (`CityResponse.timeZone`), `TIME_ZONE` by default: `startDate` carries its offset. */
  timeZone?: string
}>

/**
 * A public page's `head` (`_standards/frontend.md` §9.7): title with the site
 * suffix (`title | site`, the house separator, `DECISIONS.md`), description, canonical of the
 * current language, reciprocal `hreflang` of the three versions plus `x-default` (the `pt-BR` one),
 * Open Graph (`og:type` and `og:image` per page) and the Twitter card.
 *
 * Title and description already arrive translated from the route (`m.*()`), and the language is
 * the request's: `head` runs on SSR inside the `paraglideMiddleware` context.
 *
 * _doc-lib/paraglide.md#/runtime (`localizeUrl`),
 * _doc-lib/tanstack-router.md#guide/document-head-management.
 */
export function pageHead({
  title,
  description = m.site_description(),
  pathname,
  image,
  type = 'website',
  noindex = false,
  structuredData = [],
  matches = [],
}: PageHeadInput) {
  const missing = isNotFoundHead(matches)
  const siteTitle = m.site_title()
  let fullTitle: string = siteTitle
  if (title) fullTitle = `${title} | ${siteTitle}`
  // The tab names the screen that is shown: the route's title would say "Notícia" over the 404.
  if (missing) fullTitle = `${m.kit_not_found_title()} | ${siteTitle}`

  const locale = getLocale()
  const canonical = localizedUrl(pathname, locale)
  let cardImage = OG_IMAGE
  let twitterCard = 'summary'
  if (image) {
    cardImage = new URL(image, env.VITE_SITE_URL).href
    twitterCard = 'summary_large_image'
  }

  const meta = [
    { title: fullTitle },
    { name: 'description', content: description },
    { property: 'og:title', content: fullTitle },
    { property: 'og:description', content: description },
    { property: 'og:type', content: type },
    { property: 'og:image', content: cardImage },
    { property: 'og:locale', content: ogLocale(locale) },
    { name: 'twitter:card', content: twitterCard },
    { name: 'twitter:title', content: fullTitle },
    { name: 'twitter:description', content: description },
    { name: 'twitter:image', content: cardImage },
  ]
  if (noindex || missing) meta.push(...noindexMeta(false))

  // An address that does not exist has no canonical, no translated versions and no structured data.
  if (missing) return { meta, links: [], scripts: [] }

  meta.push({ property: 'og:url', content: canonical })

  const links: Array<{ rel: string; href: string; hrefLang?: string }> = [
    { rel: 'canonical', href: canonical },
    ...alternateLinks(pathname).map((link) => ({ rel: 'alternate', ...link })),
  ]

  const scripts = structuredData.map((children) => ({
    type: 'application/ld+json',
    children,
  }))

  return { meta, links, scripts }
}

/** The `robots` meta of a page outside the index. `indexable` absent or `true` generates nothing. */
export function noindexMeta(
  indexable: boolean | undefined,
): Array<{ name: string; content: string }> {
  if (indexable !== false) return []

  return [{ name: 'robots', content: 'noindex, nofollow' }]
}

/**
 * The two `theme-color` metas of the root: the browser paints its bars with the page background of
 * the theme the system asks for (`media`), so the bar and the page are one surface in light and in
 * dark. The values are the theme's `--background` (`lib/theme-color.ts`, generated).
 * https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/meta/name/theme-color
 */
export function themeColorMeta(): Array<{
  name: string
  media: string
  content: string
}> {
  return [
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
  ]
}

/** JSON-LD written for `<script>`: the escaped `<` prevents closing the tag from the inside. */
export function jsonLd(data: Readonly<Record<string, unknown>>): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c')
}

/** The root's `Organization` (`frontend.md` §9.7). */
export function organizationJsonLd(): string {
  return jsonLd({
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: m.site_title(),
    url: env.VITE_SITE_URL,
    logo: LOGO,
  })
}

/** A `BreadcrumbList` do detalhe (`frontend.md` §9.7): URLs absolutas no idioma atual. */
export function breadcrumbJsonLd(items: ReadonlyArray<BreadcrumbItem>): string {
  const locale = getLocale()

  return jsonLd({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: localizedUrl(item.pathname, locale),
    })),
  })
}

/** A bracket's `SportsEvent` (`frontend.md` §9.7, domain type). */
export function sportsEventJsonLd({
  name,
  description,
  sport,
  pathname,
  scheduledAt,
  timeZone,
}: SportsEventInput): string {
  const event: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    name,
    description,
    sport,
    url: localizedUrl(pathname, getLocale()),
    organizer: { '@type': 'Organization', name: m.site_title() },
  }
  const [first] = scheduledAt
    .flatMap((value) => {
      if (value === null) return []

      return [localDateTime(value, timeZone)]
    })
    .sort((a, b) => a.toMillis() - b.toMillis())
  if (first) event.startDate = first.toISO()

  return jsonLd(event)
}
