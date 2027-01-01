import { ArrowRightIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { projects } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { CONTACT_SECTION_ID, ContactSection } from '../contact/contact-section'
import { AboutTeam } from '../landing/about-team'
import { FeaturedProject } from '../landing/featured-project'
import { FrequentQuestions } from '../landing/frequent-questions'
import { HeroScreens, HERO_SCREENS } from '../landing/hero-screens'
import { ProcessSteps } from '../landing/process-steps'
import { ProjectCarousel } from '../landing/project-carousel'
import { PROJECTS_SECTION_ID, ProjectsGrid } from '../landing/projects-grid'
import { ServiceGrid } from '../landing/service-grid'
import { PageHero } from '../page-hero'

export function Home(): React.JSX.Element {
  return (
    <>
      <PageHero
        slot="home-hero"
        eyebrow={m.home_origin()}
        title={m.home_hero_title()}
        lead={m.home_hero_lead()}
        aside={<HeroScreens screens={HERO_SCREENS} />}
      >
        <div className="flex flex-col items-center gap-1 sm:flex-row sm:flex-wrap sm:gap-4">
          <a
            href={'#'.concat(CONTACT_SECTION_ID)}
            className={buttonVariants({
              size: 'lg',
              className: 'hero-action',
            })}
          >
            {m.home_hero_cta()} <ArrowRightIcon aria-hidden="true" />
          </a>
          <a
            href={'#'.concat(PROJECTS_SECTION_ID)}
            className={buttonVariants({
              variant: 'link',
              size: 'lg',
              className:
                'hero-action px-3 text-foreground underline underline-offset-4',
            })}
          >
            {m.home_hero_secondary()}
          </a>
        </div>
      </PageHero>

      <nav
        aria-label={m.portfolio_projects_title()}
        className="mx-auto mb-8 max-w-page px-4 md:mb-12 md:px-8"
      >
        <ul className="flex flex-wrap items-center justify-center gap-x-2 py-3 lg:justify-between">
          {projects.map((project) => (
            <li key={project.slug}>
              <a
                href={'#'.concat(project.slug)}
                className={buttonVariants({
                  variant: 'ghost',
                  className:
                    'min-h-11 px-2 text-base font-bold text-muted-foreground',
                })}
              >
                {project.title}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <ProjectCarousel />
      <ServiceGrid />
      <FeaturedProject />
      <ProjectsGrid />
      <ProcessSteps />
      <AboutTeam />
      <FrequentQuestions topic="home" />
      <ContactSection />
    </>
  )
}
