import { ArrowRightIcon } from '@phosphor-icons/react'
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
 * a raised surface, the other systems, how we work,
 * who we are and the form. No entrance animation (`frontend.md` §10.5).
 */
export function Home(): React.JSX.Element {
  return (
    <>
      <section
        data-slot="home-hero"
        aria-labelledby="home-hero-title"
        className="sky mb-10 pt-24 pb-10 md:mb-16 md:pt-32 md:pb-16"
      >
        <div className="mx-auto grid max-w-7xl items-center gap-7 lg:gap-12 px-4 md:px-8 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h1
              id="home-hero-title"
              className="hero-title max-w-[20ch] text-h1 font-extrabold text-balance"
            >
              <MarkedTitle text={m.home_hero_title()} />
            </h1>
            <p className="mt-4 max-w-[48ch] text-body-lg text-foreground/80">
              {m.home_hero_lead()}
            </p>
            <div className="mt-6 flex flex-col items-center gap-1 sm:flex-row sm:gap-4">
              <a
                href={'#'.concat(CONTACT_SECTION_ID)}
                className={buttonVariants({
                  size: 'lg',
                  className:
                    'w-full h-auto min-h-12 whitespace-normal py-3 sm:w-auto',
                })}
              >
                {m.home_hero_cta()} <ArrowRightIcon aria-hidden="true" />
              </a>
              <a
                href={'#'.concat(PROJECTS_SECTION_ID)}
                className={buttonVariants({
                  variant: 'link',
                  size: 'lg',
                  className: 'text-foreground underline underline-offset-4',
                })}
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
