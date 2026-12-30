import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { AspectRatio } from '#/components/ui/aspect-ratio'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { featuredProject, otherProjects } from '#/lib/projects'
import type { Project } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { ProjectStatusBadge } from '../project-status'
import { ProjectCases } from './project-cases'

/** The section the hero's second link scrolls to. */
export const PROJECTS_SECTION_ID = 'sistemas'

/** The second column sits lower, so the rows do not line up like a table. */
const COLUMN_OFFSET = ['', '']

/** The featured project has its own band above; the rest go in two columns. */
const REST = otherProjects.filter((project) => project !== featuredProject)

function ProjectCard({
  project,
  className,
}: {
  project: Project
  className?: string
}): React.JSX.Element {
  return (
    <li
      data-slot="project-card"
      id={project.slug}
      className={cn(
        'scroll-mt-24 flex flex-col overflow-hidden rounded-panel border border-border bg-card pb-6',
        className,
      )}
    >
      <AspectRatio ratio={1863 / 927} className="bg-secondary">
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
      <h3 className="mt-5 px-6 text-h4 font-bold">{project.title}</h3>
      <p className="mt-1 max-w-[60ch] px-6">{localized(project.summary)}</p>
      <p className="mt-2 px-6 text-small text-muted-foreground">
        {localized(project.client)} · {project.year}
      </p>
      <ProjectStatusBadge status={project.status} className="mt-1 px-6" />
      <a
        href={project.url}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3 inline-flex min-h-11 items-center self-start px-6 font-semibold text-foreground hover:underline underline-offset-4"
      >
        {m.home_project_link()}
        <span className="sr-only">
          : {project.title} {m.home_new_tab()}
        </span>
      </a>
    </li>
  )
}

/** "Os sistemas que fizemos": the other projects with cover and state (`lib/projects.ts`), in two
 * columns, the second one lower so the rows do not line up like a table. */
export function ProjectsGrid(): React.JSX.Element {
  return (
    <section
      id={PROJECTS_SECTION_ID}
      data-slot="home-projects"
      aria-labelledby="home-projects-title"
      className="scroll-mt-24 py-24 md:py-32"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2
          id="home-projects-title"
          className="section-title text-h2 font-extrabold"
        >
          {m.home_projects_title()}
        </h2>
        <ul className="mt-12 grid gap-x-10 gap-y-14 md:grid-cols-2">
          <ProjectCases />
          {REST.map((project, index) => (
            <ProjectCard
              key={project.slug}
              project={project}
              className={COLUMN_OFFSET[index % 2]}
            />
          ))}
        </ul>
      </div>
    </section>
  )
}
