import { createLazyFileRoute } from '@tanstack/react-router'
import type * as React from 'react'

import { ServicePage, ServiceNotFound } from './-components/service-page'

export const Route = createLazyFileRoute('/_public/services/$slug')({
  component: RouteComponent,
  notFoundComponent: ServiceNotFound,
})

function RouteComponent(): React.JSX.Element {
  const { slug } = Route.useLoaderData()

  return <ServicePage slug={slug} />
}
