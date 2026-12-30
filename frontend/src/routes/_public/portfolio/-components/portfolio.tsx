import { ArrowRightIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { projects, otherProjects } from '#/lib/projects'
import type { Project } from '#/lib/projects'
import { SERVICES } from '#/lib/services'
import { m } from '#/paraglide/messages'

import { ClosingCta } from '../../-components/landing/closing-cta'
import { HeroScreens } from '../../-components/landing/hero-screens'
import { ProjectCases } from '../../-components/landing/project-cases'
import { PageHero } from '../../-components/page-hero'
import { ProjectStatusBadge } from '../../-components/project-status'

const PROJECTS_ID = 'sistemas'

/** Rows of two cards, the wide one alternating sides, as in ClickSoft's cases. */
const SPAN = [
  ['md:col-span-7', 'md:col-span-5'],
  ['md:col-span-5', 'md:col-span-7'],
] as const

const HERO_SCREENS = SERVICES.flatMap((service) => {
  if (service.screen?.device === 'desktop') return [service.screen]

  return []
}).slice(0, 2)

/** The panel colour behind each card's screenshot; they rotate so the grid has rhythm. */
const PANEL = ['bg-tint-mint', 'bg-tint-peach', 'bg-tint-lime'] as const

function ProjectCard({
  project,
  index,
}: {
  project: Project
  index: number
}): React.JSX.Element {
  const row = SPAN[Math.floor(index / 2) % 2]
  const span = row?.[index % 2]
  const panel = PANEL[index % PANEL.length]

  return (
    <li data-slot="project-card" className={cn('flex flex-col', span)}>
      <div className={cn('overflow-hidden rounded-panel', panel)}>
        <Picture
          src={project.image}
          alt={m.home_project_shot_alt({ name: project.title })}
          width={1863}
          height={927}
          placement="fold"
          style={{ objectPosition: project.focus }}
          className="aspect-[1863/927] size-full object-cover md:aspect-[4/3]"
        />
      </div>
      <h3 className="mt-5 text-h4 font-bold">{project.title}</h3>
      <p className="text-small text-muted-foreground">
        {localized(project.client)} · {project.year}
      </p>
      <p className="mt-3 max-w-[62ch]">{localized(project.summary)}</p>
      <p className="mt-2 max-w-[62ch] text-small text-muted-foreground">
        {project.tech.join(', ')}
      </p>
      <ProjectStatusBadge status={project.status} className="mt-1" />
      <a
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-11 items-center gap-1 self-start font-semibold text-foreground hover:underline underline-offset-4"
      >
        {m.home_project_link()}
        <ArrowRightIcon aria-hidden="true" />
        <span className="sr-only">
          : {project.title} {m.home_new_tab()}
        </span>
      </a>
    </li>
  )
}

/**
 * The portfolio, in the shape of ClickSoft's cases: the cover with the screens leaving the panel,
 * the heading with the count, and the systems in rows that alternate a wide and a narrow card.
 * Each one leads to its live site, in another tab: what proves the work is the product running.
 */
export function Portfolio(): React.JSX.Element {
  return (
    <>
      <PageHero
        eyebrow={m.portfolio_eyebrow()}
        title={`${m.portfolio_hero_title1()} ${m.portfolio_hero_title2()} ${m.portfolio_hero_title3()}`}
        lead={m.portfolio_hero_description()}
        aside={<HeroScreens screens={HERO_SCREENS} />}
      >
        <div className="flex flex-col items-center gap-1 sm:flex-row sm:flex-wrap sm:gap-x-6">
          <Link
            to="/contact"
            className={buttonVariants({
              size: 'lg',
              className:
                'w-full h-auto min-h-12 whitespace-normal py-3 sm:w-auto',
            })}
          >
            {m.home_hero_cta()} <ArrowRightIcon aria-hidden="true" />
          </Link>
          <a
            href={'#'.concat(PROJECTS_ID)}
            className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-primary"
          >
            {m.home_hero_secondary()}
          </a>
        </div>
      </PageHero>

      <section
        id={PROJECTS_ID}
        data-slot="portfolio-list"
        aria-labelledby="portfolio-projects-title"
        className="scroll-mt-24 py-12 md:py-20"
      >
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="portfolio-projects-title"
              className="section-title text-h2 font-extrabold"
            >
              {m.portfolio_projects_title()}
            </h2>
            <p className="text-small text-muted-foreground">
              {m.portfolio_count({ count: projects.length })}
            </p>
          </div>
          <ul className="mt-10 grid gap-x-6 gap-y-14 md:grid-cols-12">
            <ProjectCases />
            {otherProjects.map((project, index) => (
              <ProjectCard key={project.slug} project={project} index={index} />
            ))}
          </ul>
        </div>
      </section>

      <ClosingCta />
    </>
  )
}
