import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { AspectRatio } from '#/components/ui/aspect-ratio'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { projects } from '#/lib/projects'
import type { Project } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { ProjectStatusBadge } from '../project-status'

/** The section the hero's second link scrolls to. */
export const PROJECTS_SECTION_ID = 'sistemas'

/** 3 + 2: the first row in thirds, the second in halves, so the grid has no empty slot. */
const CELL = [
  'lg:col-span-2',
  'lg:col-span-2',
  'lg:col-span-2',
  'lg:col-span-3',
  'lg:col-span-3',
]

function ProjectCard({
  project,
  className,
}: {
  project: Project
  className?: string
}): React.JSX.Element {
  return (
    <li data-slot="project-card" className={cn('flex flex-col', className)}>
      <AspectRatio
        ratio={1863 / 927}
        className="overflow-hidden border border-border bg-secondary"
      >
        <Picture
          src={project.image}
          alt={m.home_project_shot_alt({ name: project.title })}
          width={1863}
          height={927}
          placement="fold"
          style={{ objectPosition: project.focus }}
          className="size-full object-cover"
        />
      </AspectRatio>
      <h3 className="mt-4 text-h4">{project.title}</h3>
      <p className="mt-1 max-w-[60ch]">{localized(project.summary)}</p>
      <p className="mt-2 text-small text-muted-foreground">
        {localized(project.client)} · {project.year}
      </p>
      <ProjectStatusBadge status={project.status} className="mt-1" />
      <a
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-11 items-center self-start underline underline-offset-4 hover:text-highlight"
      >
        {m.home_project_link()}
        <span className="sr-only">
          : {project.title} {m.home_new_tab()}
        </span>
      </a>
    </li>
  )
}

/** "Os sistemas que fizemos": the five live projects with cover and state (`lib/projects.ts`). */
export function ProjectsGrid(): React.JSX.Element {
  return (
    <section
      id={PROJECTS_SECTION_ID}
      data-slot="home-projects"
      aria-labelledby="home-projects-title"
      className="scroll-mt-24 border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2 id="home-projects-title" className="text-h2">
          {m.home_projects_title()}
        </h2>
        <ul className="mt-10 grid gap-x-8 gap-y-12 md:grid-cols-2 lg:grid-cols-6">
          {projects.map((project, index) => (
            <ProjectCard
              key={project.slug}
              project={project}
              className={CELL[index]}
            />
          ))}
        </ul>
      </div>
    </section>
  )
}
