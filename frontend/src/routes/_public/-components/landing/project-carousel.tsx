import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from '#/components/ui/carousel'
import { localized } from '#/lib/i18n'
import { projects } from '#/lib/projects'
import { m } from '#/paraglide/messages'

/**
 * The strip right under the hero, as ClickSoft's: every system as a tall card on a soft panel, to
 * run through sideways with the two arrows. The detail of each one comes further down.
 */
export function ProjectCarousel(): React.JSX.Element {
  return (
    <section
      data-slot="home-carousel"
      aria-label={m.home_carousel_label()}
      className="pb-16 md:pb-24"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <Carousel opts={{ align: 'start', dragFree: true }}>
          <CarouselContent className="-ml-4">
            {projects.map((project) => (
              <CarouselItem
                key={project.slug}
                className="basis-4/5 pl-4 sm:basis-1/2 lg:basis-1/3"
              >
                <a
                  href={'#'.concat(project.slug)}
                  className="group block rounded-panel focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <figure>
                    <div className="aspect-[4/3] overflow-hidden rounded-panel bg-tint-mint">
                      <Picture
                        src={project.image}
                        alt={m.home_project_shot_alt({ name: project.title })}
                        width={1863}
                        height={927}
                        placement="fold"
                        style={{ objectPosition: project.focus }}
                        className="size-full object-cover"
                      />
                    </div>
                    <figcaption className="mt-3">
                      <span className="block font-semibold group-hover:underline">
                        {project.title}
                      </span>
                      <span className="block text-small text-muted-foreground">
                        {localized(project.client)}
                      </span>
                    </figcaption>
                  </figure>
                </a>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="static size-11 mt-6 mr-2 inline-flex translate-y-0" />
          <CarouselNext className="static size-11 mt-6 inline-flex translate-y-0" />
        </Carousel>
      </div>
    </section>
  )
}
