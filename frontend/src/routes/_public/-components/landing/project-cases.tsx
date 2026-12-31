import { ArrowsOutSimpleIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '#/components/ui/accordion'
import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '#/components/ui/dialog'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '#/components/ui/tabs'
import { cn } from '#/lib/cn'
import { localized } from '#/lib/i18n'
import { cases } from '#/lib/projects'
import type { Project, ProjectTask } from '#/lib/projects'
import { m } from '#/paraglide/messages'

import { ProjectStatusBadge } from '../project-status'

/** _doc-lib/base-ui.md#react/components/dialog. Keep the native size available on small screens. */
function TaskScreen({
  task,
  project,
}: {
  task: ProjectTask
  project: Project
}): React.JSX.Element {
  const title = [project.title, task.label()].join(' · ')
  const image = {
    src: task.image,
    alt: title,
    width: task.width,
    height: task.height,
  }
  return (
    <Dialog>
      <DialogTrigger className="group relative flex aspect-[3/2] w-full cursor-zoom-in items-center justify-center overflow-hidden bg-secondary p-2 focus-ring sm:p-4">
        <Picture
          {...image}
          placement="fold"
          className="max-h-full max-w-full object-contain"
        />
        <span className="absolute right-2 bottom-2 flex min-h-11 min-w-11 items-center justify-center bg-primary text-primary-foreground group-hover:bg-accent group-hover:text-accent-foreground">
          <ArrowsOutSimpleIcon aria-hidden="true" size={20} />
          <span className="sr-only">
            {m.project_zoom()} · {title}
          </span>
        </span>
      </DialogTrigger>
      <DialogContent className="grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-[min(92vw,76rem)] [&_[data-slot=dialog-close]]:size-11">
        <DialogTitle className="pr-10">{title}</DialogTitle>
        <div
          tabIndex={0}
          role="region"
          aria-label={title}
          className="min-h-0 overflow-auto overscroll-contain focus-ring"
        >
          <Picture
            {...image}
            placement="top"
            className="w-full min-w-[44rem]"
          />
        </div>
        {project.sampleData && (
          <p className="text-small text-muted-foreground">
            {m.project_sample()}
          </p>
        )}
      </DialogContent>
    </Dialog>
  )
}

/** _doc-lib/base-ui.md#react/components/tabs. The task, outcome and screenshot change together. */
export function ProjectCases(): React.JSX.Element {
  return (
    <>
      {cases.map((project) => {
        const tasks = project.tasks
        if (!tasks) return null
        return (
          <li
            key={project.slug}
            data-slot="project-card"
            id={project.slug}
            className="col-span-full min-w-0 scroll-mt-24"
          >
            <Card className="gap-0 p-4 text-body sm:p-7 lg:p-10">
              <Tabs
                defaultValue={tasks[0].image}
                className="gap-4 md:relative md:min-h-[21rem] md:justify-center md:pr-[57%] lg:min-h-[26rem]"
              >
                <div className="min-w-0">
                  <p className="text-small text-muted-foreground">
                    <ProjectStatusBadge status={project.status} /> ·{' '}
                    {project.year}
                  </p>
                  <h3 className="mt-2 text-h2 font-extrabold text-headline">
                    {project.title}
                  </h3>
                  <p className="mt-2 max-w-[45ch] text-body-lg font-semibold">
                    {localized(project.summary)}
                  </p>
                  <TabsList
                    aria-label={project.title}
                    className="mt-5 max-w-full flex-wrap justify-start gap-1 group-data-horizontal/tabs:h-auto"
                  >
                    {tasks.map((task) => (
                      <TabsTrigger
                        key={task.image}
                        value={task.image}
                        className="px-2 py-3 text-foreground data-active:bg-primary data-active:font-bold data-active:text-primary-foreground data-active:underline data-active:underline-offset-4 dark:data-active:bg-primary dark:data-active:text-primary-foreground data-active:hover:text-primary-foreground dark:data-active:hover:text-primary-foreground sm:px-4"
                      >
                        {task.label()}
                      </TabsTrigger>
                    ))}
                  </TabsList>
                </div>
                {tasks.map((task) => (
                  <TabsContent
                    key={task.image}
                    value={task.image}
                    className="min-w-0 flex-none"
                  >
                    <p className="mb-4 max-w-[48ch] text-base text-muted-foreground lg:min-h-24">
                      {task.outcome()}
                    </p>
                    <div className="md:absolute md:inset-y-0 md:right-0 md:flex md:w-[54%] md:items-center">
                      <TaskScreen task={task} project={project} />
                    </div>
                  </TabsContent>
                ))}
              </Tabs>
              <Accordion className="mt-4 border-t pt-2">
                <AccordionItem>
                  <AccordionTrigger className="py-3 font-semibold text-headline">
                    {m.project_details()}
                  </AccordionTrigger>
                  <AccordionContent>
                    <p className="max-w-[68ch]">
                      {localized(project.description)}
                    </p>
                    <p className="my-3 text-small text-muted-foreground">
                      {project.tech.join(' · ')}
                    </p>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
              <a
                href={project.url}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(
                  buttonVariants({ size: 'lg' }),
                  'hero-action mt-2 self-start',
                )}
              >
                {m.home_project_link()}
                <span className="sr-only">
                  {' '}
                  · {project.title} {m.home_new_tab()}
                </span>
              </a>
            </Card>
          </li>
        )
      })}
    </>
  )
}
