import type * as React from 'react'

import {
  NotFoundPage,
  NotFoundPageActions,
  NotFoundPageHomeButton,
  NotFoundPageTitle,
} from '#/components/common/route-status/not-found-page'
import { buttonVariants } from '#/components/ui/button'
import { getServiceBySlug } from '#/lib/services'
import type { Service } from '#/lib/services'
import { m } from '#/paraglide/messages'

import {
  CONTACT_SECTION_ID,
  ContactSection,
} from '../../-components/contact/contact-section'
import { ProcessSteps } from '../../-components/landing/process-steps'
import { ScreenFigure } from '../../-components/landing/screen-figure'

/** The MVP's own block: the timeline the owner gave and what the first version brings. */
const MVP_INCLUDES = [
  m.service_mvp_include_screens,
  m.service_mvp_include_login,
  m.service_mvp_include_panel,
  m.service_mvp_include_publish,
] as const

function MvpFacts(): React.JSX.Element {
  return (
    <dl
      data-slot="service-mvp-facts"
      className="mt-8 grid gap-6 border-t border-border pt-6 sm:grid-cols-2"
    >
      <div>
        <dt className="font-semibold">{m.service_mvp_deadline_title()}</dt>
        <dd className="mt-1 text-h4">{m.service_mvp_deadline()}</dd>
      </div>
      <div>
        <dt className="font-semibold">{m.service_mvp_includes_title()}</dt>
        <dd className="mt-1">
          <ul className="list-inside list-disc marker:text-highlight">
            {MVP_INCLUDES.map((item, index) => (
              <li key={index}>{item()}</li>
            ))}
          </ul>
        </dd>
      </div>
    </dl>
  )
}

/** One step of the page: the title on the left, the text over the rest of the width. */
function Block({
  title,
  slot,
  children,
}: {
  title: string
  slot: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <section data-slot={slot} className="py-12 md:py-16">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 md:px-8 lg:grid-cols-12">
        <h2 className="text-h3 font-bold lg:col-span-4">{title}</h2>
        <div className="lg:col-span-8">{children}</div>
      </div>
    </section>
  )
}

/** The real example: the case in text and, when there is one, its screen. */
function Example({ service }: { service: Service }): React.JSX.Element | null {
  if (!service.example) return null

  return (
    <Block title={m.service_example_title()} slot="service-example">
      <p className="max-w-[65ch] text-body-lg">{service.example()}</p>
    </Block>
  )
}

/**
 * A service page, in the mould the owner chose: the problem, what we do, the real example with a
 * screen, how we work, the page's questions and the form with the type already marked.
 */
export function ServicePage({ slug }: { slug: string }): React.JSX.Element {
  const service = getServiceBySlug(slug)
  if (!service) return <ServiceNotFound />

  return (
    <>
      <section
        data-slot="service-hero"
        className="px-4 pt-24 pb-12 md:px-8 md:pt-28 md:pb-16"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-12 rounded-3xl bg-tint-mint p-6 sm:p-10 md:p-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="text-small font-semibold text-highlight">
              {m.service_eyebrow()}
            </p>
            <h1 className="mt-2 max-w-[20ch] text-h2 font-bold tracking-tight text-balance md:text-h1">
              {service.name()}
            </h1>
            <p className="mt-6 max-w-[55ch] text-body-lg text-foreground/80">
              {service.summary()}
            </p>
            <a
              href={'#'.concat(CONTACT_SECTION_ID)}
              className={buttonVariants({ size: 'lg', className: 'mt-8' })}
            >
              {m.home_service_cta()}
            </a>
          </div>
          {service.screen && (
            <ScreenFigure
              screen={service.screen}
              placement="lcp"
              className="lg:col-span-6"
            />
          )}
        </div>
      </section>

      <Block title={m.service_problem_title()} slot="service-problem">
        <p className="max-w-[65ch] text-body-lg">{service.problem()}</p>
      </Block>

      <Block title={m.service_offer_title()} slot="service-offer">
        <p className="max-w-[65ch] text-body-lg">{service.offer()}</p>
        {service.id === 'mvp' && <MvpFacts />}
      </Block>

      <Example service={service} />
      <ProcessSteps />
      <ContactSection projectType={service.id} />
    </>
  )
}

export function ServiceNotFound(): React.JSX.Element {
  return (
    <NotFoundPage className="min-h-[80dvh]">
      <NotFoundPageTitle>{m.service_not_found()}</NotFoundPageTitle>
      <NotFoundPageActions>
        <NotFoundPageHomeButton to="/">{m.nav_home()}</NotFoundPageHomeButton>
      </NotFoundPageActions>
    </NotFoundPage>
  )
}
