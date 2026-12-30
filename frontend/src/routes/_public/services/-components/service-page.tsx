import { ArrowRightIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import {
  NotFoundPage,
  NotFoundPageActions,
  NotFoundPageHomeButton,
  NotFoundPageTitle,
} from '#/components/common/route-status/not-found-page'
import { buttonVariants } from '#/components/ui/button'
import { getServiceBySlug } from '#/lib/services'
import { m } from '#/paraglide/messages'

import {
  CONTACT_SECTION_ID,
  ContactSection,
} from '../../-components/contact/contact-section'
import { HeroScreens } from '../../-components/landing/hero-screens'
import { ProcessSteps } from '../../-components/landing/process-steps'
import { PageHero } from '../../-components/page-hero'

/** The MVP's own block: the timeline the owner gave and what the first version brings. */
const MVP_INCLUDES = [
  m.service_mvp_include_screens,
  m.service_mvp_include_login,
  m.service_mvp_include_panel,
  m.service_mvp_include_publish,
] as const

/** The MVP's two facts as tiles, as the strip of figures under ClickSoft's service hero. */
function MvpFacts(): React.JSX.Element {
  return (
    <section
      data-slot="service-mvp-facts"
      className="mx-auto max-w-7xl px-4 pb-12 md:px-8"
    >
      <dl className="grid gap-4 md:grid-cols-2">
        <div className="rounded-photo bg-tint-mint p-6">
          <dt className="text-small text-muted-foreground">
            {m.service_mvp_deadline_title()}
          </dt>
          <dd className="mt-1 text-h3 font-bold">{m.service_mvp_deadline()}</dd>
        </div>
        <div className="rounded-photo bg-tint-mint p-6">
          <dt className="text-small text-muted-foreground">
            {m.service_mvp_includes_title()}
          </dt>
          <dd className="mt-2">
            <ul className="list-inside list-disc marker:text-highlight">
              {MVP_INCLUDES.map((item, index) => (
                <li key={index}>{item()}</li>
              ))}
            </ul>
          </dd>
        </div>
      </dl>
    </section>
  )
}

/** One open column of the summary: small number, bold title, the text. No card around it. */
function Column({
  index,
  title,
  children,
}: {
  index: number
  title: string
  children: React.ReactNode
}): React.JSX.Element {
  return (
    <li>
      <span className="text-small font-bold font-mono text-foreground tabular-nums">
        {String(index).padStart(2, '0')}
      </span>
      <h2 className="mt-3 text-h4 font-bold">{title}</h2>
      <p className="mt-3 max-w-[48ch] text-muted-foreground">{children}</p>
    </li>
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
      <PageHero
        eyebrow={m.service_eyebrow()}
        title={service.name()}
        lead={service.summary()}
        aside={service.screen && <HeroScreens screens={[service.screen]} />}
      >
        <a
          href={'#'.concat(CONTACT_SECTION_ID)}
          className={buttonVariants({
            size: 'lg',
            className:
              'w-full h-auto min-h-12 whitespace-normal py-3 sm:w-auto',
          })}
        >
          {m.home_service_cta()} <ArrowRightIcon aria-hidden="true" />
        </a>
      </PageHero>

      {service.id === 'mvp' && <MvpFacts />}

      <section data-slot="service-summary" className="py-12 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <ol className="grid gap-7 md:grid-cols-3 xl:gap-12">
            <Column index={1} title={m.service_problem_title()}>
              {service.problem()}
            </Column>
            <Column index={2} title={m.service_offer_title()}>
              {service.offer()}
            </Column>
            {service.example && (
              <Column index={3} title={m.service_example_title()}>
                {service.example()}
              </Column>
            )}
          </ol>
        </div>
      </section>

      <ProcessSteps dark />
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
