import { createFileRoute } from '@tanstack/react-router'

import { articles } from '#/lib/articles'
import { readRuntimeEnv } from '#/lib/server-env'
import { SERVICE_PAGES } from '#/lib/services'
import { sitemapResponse } from '#/lib/sitemap'
import type { SitemapSource } from '#/lib/sitemap'

/**
 * The site's fixed pages, without a language prefix. The kit writes each one in all three
 * languages, with the siblings' `hreflang` and the `x-default` in pt-BR (`lib/sitemap.ts`).
 */
const STATIC_PATHNAMES = [
  '/',
  '/portfolio',
  '/blog',
  '/faq',
  '/career',
  '/contact',
] as const

/**
 * The project's indexable pages (an extension point, DECISIONS.md #950): one source per group,
 * the static list first, then the service pages (`lib/services.ts`) and the articles, each mapping its records to `SitemapEntry`
 * (`pathname` without language prefix, `lastModified`). The articles come from `lib/articles.ts`,
 * and not from a list written here: a new article enters the sitemap in the same commit that
 * publishes it. The domain root answers 307 to `/pt-br` (`DECISIONS.md` #384), and the kit never
 * lists it without a prefix. The kit writes the XML, one entry per language with `hreflang`,
 * the per-source failure and the cache (`lib/sitemap.ts`, `frontend.md` §9.7).
 */
const SOURCES: ReadonlyArray<SitemapSource> = [
  () => STATIC_PATHNAMES.map((pathname) => ({ pathname })),
  () =>
    SERVICE_PAGES.map((service) => ({
      pathname: '/services/'.concat(service.slug),
    })),
  () =>
    articles.map((article) => ({
      pathname: '/blog/'.concat(article.slug),
      lastModified: article.date,
    })),
]

/**
 * A server route and not a `public/` file: the absolute URL and the empty sitemap outside
 * production depend on the environment, read inside the handler so the same image serves both
 * (_doc-lib/tanstack-start.md#guide/server-routes,
 * https://tanstack.com/start/latest/docs/framework/react/guide/server-routes).
 */
export const Route = createFileRoute('/sitemap.xml')({
  server: {
    handlers: {
      GET: () =>
        sitemapResponse({
          indexable: readRuntimeEnv(process.env).indexable,
          sources: SOURCES,
        }),
    },
  },
})
