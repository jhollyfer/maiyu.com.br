import { createFileRoute, notFound } from '@tanstack/react-router'

import { breadcrumbJsonLd, pageHead } from '#/lib/page-head'
import { getServiceBySlug } from '#/lib/services'
import { m } from '#/paraglide/messages'

/**
 * A service page (`/services/<slug>`), one per item of `lib/services.ts`. The content lives in code,
 * so the `beforeLoad` only finds the service and throws `notFound()` for a slug that does not exist: the
 * router answers 404 and draws the `notFoundComponent`, never an empty page with a 200
 * (_doc-lib/tanstack-router.md#guide/not-found-errors,
 * https://tanstack.com/router/latest/docs/framework/react/guide/not-found-errors).
 */
export const Route = createFileRoute('/_public/services/$slug')({
  beforeLoad: ({ params }) => {
    const service = getServiceBySlug(params.slug)
    if (!service) throw notFound()
  },
  head: ({ params }) => {
    const pathname = '/services/'.concat(params.slug)
    const service = getServiceBySlug(params.slug)
    if (!service)
      return pageHead({
        pathname,
        title: m.service_not_found(),
        noindex: true,
      })

    return pageHead({
      pathname,
      title: service.metaTitle(),
      description: service.summary(),
      structuredData: [
        breadcrumbJsonLd([
          { name: m.nav_home(), pathname: '/' },
          { name: service.name(), pathname },
        ]),
      ],
    })
  },
})
