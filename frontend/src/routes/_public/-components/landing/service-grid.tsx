import type * as React from 'react'

import { SERVICES } from '#/lib/services'
import { m } from '#/paraglide/messages'

import { ServiceLink } from './service-link'

/**
 * "O que fazemos": the six services as a numbered grid, each leading to its own page. The number
 * and the 1 px line organise the list; there is no icon, no tab and nothing to hover to read.
 */
export function ServiceGrid(): React.JSX.Element {
  return (
    <section
      data-slot="home-services"
      aria-labelledby="home-services-title"
      className="border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2
          id="home-services-title"
          className="max-w-[24ch] text-h2 text-balance"
        >
          {m.home_services_title()}
        </h2>
        <ol className="mt-12 grid gap-x-10 gap-y-12 md:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service, index) => (
            <li
              key={service.id}
              data-slot="service-item"
              className="flex flex-col border-t border-foreground pt-5"
            >
              <span className="text-small font-semibold text-highlight tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-3 text-h4">{service.name()}</h3>
              <p className="mt-3 max-w-[48ch] text-muted-foreground">
                {service.summary()}
              </p>
              <ServiceLink
                service={service}
                className="mt-6 inline-flex min-h-11 items-center self-start font-semibold underline underline-offset-4 hover:text-highlight"
              >
                {m.home_service_link()}
                <span className="sr-only">: {service.name()}</span>
              </ServiceLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
