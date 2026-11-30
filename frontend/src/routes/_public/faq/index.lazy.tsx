import { createLazyFileRoute } from '@tanstack/react-router'
import type * as React from 'react'

import { FaqPage } from './-components/faq-page'

export const Route = createLazyFileRoute('/_public/faq/')({
  component: RouteComponent,
})

function RouteComponent(): React.JSX.Element {
  return <FaqPage />
}
