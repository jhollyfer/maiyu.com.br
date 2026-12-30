import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { featuredProject } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { ProjectStatusBadge } from '../project-status'

/**
 * The project that best shows the work, in a full-width band on a raised surface: the cover on one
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
      className="scroll-mt-24 bg-surface py-24 md:py-32"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 md:px-8 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="text-small font-bold tracking-wide text-foreground uppercase">
            {m.home_featured_eyebrow()}
          </p>
          <h2
            id="home-featured-title"
            className="mt-3 section-title text-h2 font-extrabold text-balance"
          >
            {project.title}
          </h2>
          <p className="mt-5 max-w-[48ch] text-body-lg text-foreground/85">
            {localized(project.summary)}
          </p>
          <p className="mt-4 text-small text-foreground/70">
            {localized(project.client)} · {project.year}
          </p>
          <ul className="mt-5 flex flex-wrap gap-2">
            {project.tech.map((tech) => (
              <li
                key={tech}
                className="rounded-full border border-foreground/25 px-3 py-1 text-small"
              >
                {tech}
              </li>
            ))}
          </ul>
          <ProjectStatusBadge
            status={project.status}
            className="mt-5 block text-foreground/70"
          />
          <a
            href={project.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ size: 'lg' }), 'mt-8')}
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
            className="aspect-[1863/927] w-full rounded-photo object-cover"
          />
        </div>
      </div>
    </section>
  )
}
