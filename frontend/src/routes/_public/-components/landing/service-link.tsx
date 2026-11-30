import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { serviceAnchor } from '#/lib/services'
import type { Service } from '#/lib/services'

type ServiceLinkProps = Readonly<
  Omit<React.ComponentProps<'a'>, 'href'> & {
    service: Service
    /** The place on the destination: `contato` for the form of the service page. */
    hash?: string
  }
>

/**
 * The link to a service: its page when it has one, otherwise its tab on the home
 * (`/#servico-<slug>`), so no link ever points to an empty `#` while the other pages are not
 * published (`lib/services.ts`, `hasPage`).
 */
export function ServiceLink({
  service,
  hash,
  ...props
}: ServiceLinkProps): React.JSX.Element {
  if (service.hasPage)
    return (
      <Link
        to="/services/$slug"
        params={{ slug: service.slug }}
        hash={hash}
        {...props}
      />
    )

  return <Link to="/" hash={serviceAnchor(service)} {...props} />
}
