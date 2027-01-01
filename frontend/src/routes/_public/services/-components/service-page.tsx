import { ArrowRightIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import {
  NotFoundPage,
  NotFoundPageActions,
  NotFoundPageHomeButton,
  NotFoundPageTitle,
} from '#/components/common/route-status/not-found-page'
import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { getServiceBySlug } from '#/lib/services'
import { m } from '#/paraglide/messages'
import { FrequentQuestions } from '#/routes/_public/-components/landing/frequent-questions'

import {
  CONTACT_SECTION_ID,
  ContactSection,
} from '../../-components/contact/contact-section'
import { HeroScreens } from '../../-components/landing/hero-screens'
import { ProcessSteps } from '../../-components/landing/process-steps'
import { PageHero } from '../../-components/page-hero'
import { StageGuide } from './stage-guide'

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
      className="mx-auto max-w-page px-4 pb-12 md:px-8"
    >
      <dl className="grid gap-4 md:grid-cols-2">
        <Card className="gap-0 bg-tint-mint p-6 text-body">
          <dt className="text-small text-muted-foreground">
            {m.service_mvp_deadline_title()}
          </dt>
          <dd className="mt-1 text-h3 font-bold">{m.service_mvp_deadline()}</dd>
        </Card>
        <Card className="gap-0 bg-tint-mint p-6 text-body">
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
        </Card>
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
 * screen, how we work and the form with the type already marked.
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
        aside={
          <>
            {service.screen && <HeroScreens screens={[service.screen]} />}
            {!service.screen && service.example && (
              <Card className="gap-3 p-6 lg:col-span-6 lg:p-9">
                <p className="text-small font-bold text-headline">
                  {m.service_example_title()}
                </p>
                <p className="max-w-[48ch] text-body-lg">{service.example()}</p>
              </Card>
            )}
          </>
        }
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-4">
          <a
            href={'#'.concat(CONTACT_SECTION_ID)}
            className={buttonVariants({
              size: 'lg',
              className: 'hero-action',
            })}
          >
            {m.home_service_cta()} <ArrowRightIcon aria-hidden="true" />
          </a>
          <a
            href="#etapa"
            className={buttonVariants({
              variant: 'link',
              size: 'lg',
              className: 'hero-action underline',
            })}
          >
            {m.stage_title()}
          </a>
        </div>
      </PageHero>

      {service.id === 'mvp' && <MvpFacts />}

      <section data-slot="service-summary" className="py-12 md:py-20">
        <div className="mx-auto max-w-page px-4 md:px-8">
          <ol className="grid gap-7 md:grid-cols-2 md:has-[>:nth-child(3)]:grid-cols-3 xl:gap-12">
            <Column index={1} title={m.service_problem_title()}>
              {service.problem()}
            </Column>
            <Column index={2} title={m.service_offer_title()}>
              {service.offer()}
            </Column>
            {service.screen && service.example && (
              <Column index={3} title={m.service_example_title()}>
                {service.example()}
              </Column>
            )}
          </ol>
        </div>
      </section>

      <StageGuide />
      <ProcessSteps dark />
      <FrequentQuestions topic={service.id} />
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
