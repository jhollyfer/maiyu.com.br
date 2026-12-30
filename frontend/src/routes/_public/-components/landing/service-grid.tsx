import type * as React from 'react'

import { SERVICES } from '#/lib/services'
import { m } from '#/paraglide/messages'

import { ServiceLink } from './service-link'

/**
 * "O que fazemos": the six services as a numbered grid, each leading to its own page. The number
 * and the pastel panels organise the list; there is no icon, no tab and nothing to hover to read.
 */
export function ServiceGrid(): React.JSX.Element {
  return (
    <section
      data-slot="home-services"
      aria-labelledby="home-services-title"
      className="py-24 md:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2
          id="home-services-title"
          className="max-w-[24ch] section-title text-h2 font-extrabold text-balance"
        >
          {m.home_services_title()}
        </h2>
        <p className="mt-4 max-w-[60ch] text-body-lg text-foreground/80">
          {m.home_services_lead()}
        </p>
        <ol className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((service, index) => (
            <li
              key={service.id}
              data-slot="service-item"
              className="service-panel flex flex-col rounded-panel p-7 md:p-8"
            >
              <span className="text-small font-bold font-mono text-foreground tabular-nums">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-3 text-h4 font-bold">{service.name()}</h3>
              <p className="mt-3 max-w-[48ch] text-foreground/80">
                {service.summary()}
              </p>
              <ServiceLink
                service={service}
                className="mt-auto inline-flex min-h-11 items-center self-start pt-6 font-semibold text-foreground hover:underline underline-offset-4"
              >
                {m.home_service_link()}&nbsp;→
                <span className="sr-only">: {service.name()}</span>
              </ServiceLink>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
