import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { HOME_FAQ } from '#/lib/faq'
import { m } from '#/paraglide/messages'

import { CONTACT_SECTION_ID, ContactSection } from '../contact/contact-section'
import { AboutTeam } from '../landing/about-team'
import { FaqSection } from '../landing/faq-section'
import { ProcessSteps } from '../landing/process-steps'
import { PROJECTS_SECTION_ID, ProjectsGrid } from '../landing/projects-grid'
import { ServiceTabs } from '../landing/service-tabs'

/**
 * The home (`docs/DESIGN.md` §1, "vitrine de produto com voz factual"): the promise with one
 * primary button, the six services as tabs with a real screen, the systems we built, how we work,
 * who we are, three questions and the form. No entrance animation (`frontend.md` §10.5).
 */
export function Home(): React.JSX.Element {
  return (
    <>
      <section
        data-slot="home-hero"
        aria-labelledby="home-hero-title"
        className="pt-28 pb-20 md:pt-36 md:pb-28"
      >
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h1
            id="home-hero-title"
            className="max-w-[22ch] text-h2 tracking-tight text-balance md:text-h1"
          >
            {m.home_hero_title()}
          </h1>
          <p className="mt-6 max-w-[65ch] text-body-lg text-foreground/80">
            {m.home_hero_lead()}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a
              href={'#'.concat(CONTACT_SECTION_ID)}
              className={buttonVariants({ size: 'lg' })}
            >
              {m.home_hero_cta()}
            </a>
            <a
              href={'#'.concat(PROJECTS_SECTION_ID)}
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-highlight"
            >
              {m.home_hero_secondary()}
            </a>
          </div>

          <h2 className="mt-16 text-h4">{m.home_services_title()}</h2>
          <ServiceTabs className="mt-4" />
        </div>
      </section>

      <ProjectsGrid />
      <ProcessSteps />
      <AboutTeam />
      <FaqSection title={m.home_faq_title()} questions={HOME_FAQ} />
      <ContactSection />
    </>
  )
}
