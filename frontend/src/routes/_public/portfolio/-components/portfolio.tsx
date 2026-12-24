import { ArrowUpRightIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { AspectRatio } from '#/components/ui/aspect-ratio'
import { buttonVariants } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { featuredProject, projects } from '#/lib/projects'
import type { Project } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { ClosingCta } from '../../-components/landing/closing-cta'
import { PageHero } from '../../-components/page-hero'
import { ProjectStatusBadge } from '../../-components/project-status'

/** The other projects, without the one already featured at the top. */
const REST = projects.filter((project) => project.slug !== featuredProject.slug)

type ProjectProps = {
  project: Project
}

/** The screenshot of the live site, in the print's proportion, with a border line. */
function ProjectShot({ project }: ProjectProps): React.JSX.Element {
  return (
    <AspectRatio
      ratio={1863 / 927}
      className="overflow-hidden rounded-3xl bg-secondary"
    >
      <Picture
        src={project.image}
        alt={project.title}
        width={1863}
        height={927}
        placement="fold"
        style={{ objectPosition: project.focus }}
        className="size-full object-cover"
      />
    </AspectRatio>
  )
}

/** Year and technologies: the sheet that goes with every project. */
function ProjectFacts({ project }: ProjectProps): React.JSX.Element {
  return (
    <dl className="grid grid-cols-[5.5rem_1fr] gap-x-6 gap-y-4 border-t border-border pt-6 text-small">
      <dt className="text-muted-foreground">{m.portfolio_year_label()}</dt>
      <dd>{project.year}</dd>
      <dt className="text-muted-foreground">{m.portfolio_stack_label()}</dt>
      <dd>
        <span className="text-small text-muted-foreground">
          {project.tech.join(', ')}
        </span>
      </dd>
    </dl>
  )
}

/** The link to the live site, which opens in another tab. */
function VisitLink({ project }: ProjectProps): React.JSX.Element {
  return (
    <a
      href={project.url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(buttonVariants({ size: 'lg' }), 'self-start')}
    >
      {m.portfolio_visit_site()}
      <ArrowUpRightIcon />
      <span className="sr-only">{project.title}</span>
    </a>
  )
}

/**
 * The portfolio: the featured product, large, and the others in ruled rows.
 *
 * Each project leads to its own site, in another tab, and not to a detail page
 * here: what proves the work is the live product. That is why the screenshot comes
 * whole, without a card crop, and the text is a list and typography.
 */
export function Portfolio(): React.JSX.Element {
  return (
    <>
      <PageHero
        title={`${m.portfolio_hero_title1()} ${m.portfolio_hero_title2()} ${m.portfolio_hero_title3()}`}
        lead={m.portfolio_hero_description()}
      />

      <section data-slot="portfolio-featured" className="py-12 md:py-20">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <article>
            <div>
              <AspectRatio
                ratio={1863 / 927}
                className="overflow-hidden rounded-3xl bg-secondary"
              >
                <Picture
                  src={featuredProject.image}
                  alt={featuredProject.title}
                  width={1863}
                  height={927}
                  placement="lcp"
                  style={{ objectPosition: featuredProject.focus }}
                  className="size-full object-cover"
                />
              </AspectRatio>
            </div>
            <div className="mt-12 grid grid-cols-1 gap-x-8 gap-y-10 md:grid-cols-12">
              <div className="md:col-span-5">
                <ProjectStatusBadge status={featuredProject.status} />
                <h2 className="mt-4 text-h1 leading-none font-bold text-balance">
                  {featuredProject.title}
                </h2>
              </div>
              <div className="flex flex-col gap-8 md:col-span-7">
                <p className="max-w-[62ch] text-lead leading-snug text-foreground/85">
                  {localized(featuredProject.description)}
                </p>
                <ProjectFacts project={featuredProject} />
                <VisitLink project={featuredProject} />
              </div>
            </div>
          </article>
        </div>
      </section>

      <section data-slot="portfolio-list" className="pb-24 md:pb-32">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="max-w-2xl pt-4 text-h2 font-bold">
            {m.home_selected_work_desc()}
          </h2>

          <ul className="mt-8 grid gap-6">
            {/*
             * The screenshot's side alternates per row: the alternation breaks the straight column of images
             * on the left and gives the magazine rhythm. It is `group-even/row:` in CSS, and not a lookup by
             * index: `SIDES[index % 2]` was typed `undefined` with `noUncheckedIndexedAccess`. On the
             * phone the order is always the source's: image, text.
             */}
            {REST.map((project) => {
              return (
                <li
                  key={project.slug}
                  className="group/row grid grid-cols-1 items-center gap-x-12 gap-y-8 rounded-3xl bg-tint-mint p-6 md:grid-cols-12 md:p-10"
                >
                  <div className="md:col-span-7 md:group-even/row:order-2">
                    <ProjectShot project={project} />
                  </div>
                  <div className="flex flex-col gap-6 md:col-span-5 md:group-even/row:order-1">
                    <ProjectStatusBadge
                      status={project.status}
                      className="self-start"
                    />
                    <h2 className="text-h2 leading-none font-bold">
                      {project.title}
                    </h2>
                    <p className="text-lead leading-snug text-foreground/85">
                      {localized(project.summary)}
                    </p>
                    <p className="max-w-[62ch] text-body text-foreground/75">
                      {localized(project.description)}
                    </p>
                    <ProjectFacts project={project} />
                    <VisitLink project={project} />
                  </div>
                </li>
              )
            })}
          </ul>
        </div>
      </section>

      <ClosingCta />
    </>
  )
}
