import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { Badge } from '#/components/ui/badge'
import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { featuredProject } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { ProjectStatusBadge } from '../project-status'

/**
 * The project that best shows the work, in a navy panel: the cover on one
 * side, the facts (client, year, state, what it solves) on the other. Facts only, taken from
 * `lib/projects.ts`; nothing here is written for the band.
 */
export function FeaturedProject(): React.JSX.Element {
  const project = featuredProject

  return (
    <section
      data-slot="home-featured"
      id={project.slug}
      aria-labelledby="home-featured-title"
      className="mx-auto max-w-page scroll-mt-24 px-4 md:px-8"
    >
      <Card className="grid items-center gap-8 bg-navy px-5 py-10 text-body text-on-navy md:p-10 lg:grid-cols-12 lg:gap-12 xl:p-14">
        <div className="lg:col-span-5">
          <p className="text-small font-bold tracking-wide text-primary uppercase">
            {m.home_featured_eyebrow()}
          </p>
          <h2
            id="home-featured-title"
            className="mt-3 section-title text-h2 font-extrabold text-balance"
          >
            {project.title}
          </h2>
          <p className="mt-5 max-w-[48ch] text-body-lg text-on-navy/90">
            {localized(project.summary)}
          </p>
          <p className="mt-4 text-small text-on-navy/85">
            {localized(project.client)} · {project.year}
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {project.tech.map((tech) => (
              <li key={tech}>
                <Badge
                  variant="outline"
                  className="h-auto border-on-navy/40 py-1 text-on-navy"
                >
                  {tech}
                </Badge>
              </li>
            ))}
          </ul>
          <ProjectStatusBadge
            status={project.status}
            className="mt-5 block text-on-navy/85"
          />
          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: 'lg' }), 'hero-action mt-8')}
          >
            {m.home_project_link()}
            <span className="sr-only">
              : {project.title} {m.home_new_tab()}
            </span>
          </a>
        </div>
        <div className="lg:col-span-7">
          <Picture
            src={project.image}
            alt={m.home_project_shot_alt({ name: project.title })}
            width={1863}
            height={927}
            placement="fold"
            style={{ objectPosition: project.focus }}
            className="aspect-[1863/927] w-full object-cover"
          />
        </div>
      </Card>
    </section>
  )
}
