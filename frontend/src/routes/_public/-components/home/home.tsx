import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { SERVICES } from '#/lib/services'
import { m } from '#/paraglide/messages'

import { CONTACT_SECTION_ID, ContactSection } from '../contact/contact-section'
import { AboutTeam } from '../landing/about-team'
import { FeaturedProject } from '../landing/featured-project'
import { HeroScreens } from '../landing/hero-screens'
import { ProcessSteps } from '../landing/process-steps'
import { ProjectCarousel } from '../landing/project-carousel'
import { PROJECTS_SECTION_ID, ProjectsGrid } from '../landing/projects-grid'
import { ServiceGrid } from '../landing/service-grid'
import { MarkedTitle } from '../marked-title'

const HERO_SCREENS = SERVICES.flatMap((service) => {
  if (service.screen?.device === 'desktop') return [service.screen]

  return []
}).slice(0, 2)

/**
 * The home (`docs/DESIGN.md` §1, "vitrine de produto com voz factual"): the promise with one
 * primary button and two real systems, the six services as a numbered grid, the featured system on
 * a navy band, the other systems, how we work,
 * who we are and the form. No entrance animation (`frontend.md` §10.5).
 */
export function Home(): React.JSX.Element {
  return (
    <>
      <section
        data-slot="home-hero"
        aria-labelledby="home-hero-title"
        className="px-4 pt-24 pb-16 md:px-8 md:pt-28 md:pb-24"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-12 overflow-hidden rounded-3xl bg-tint-mint p-6 sm:p-10 md:p-14 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <p className="flex items-center gap-2 text-small font-semibold text-highlight">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-primary"
              />
              {m.home_hero_eyebrow()}
            </p>
            <h1
              id="home-hero-title"
              className="mt-4 max-w-[20ch] text-h2 font-bold tracking-tight text-balance md:text-h1"
            >
              <MarkedTitle text={m.home_hero_title()} />
            </h1>
            <p className="mt-6 max-w-[55ch] text-body-lg text-foreground/80">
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
          </div>
          <HeroScreens screens={HERO_SCREENS} />
        </div>
      </section>

      <ProjectCarousel />
      <ServiceGrid />
      <FeaturedProject />
      <ProjectsGrid />
      <ProcessSteps />
      <AboutTeam />
      <ContactSection />
    </>
  )
}
