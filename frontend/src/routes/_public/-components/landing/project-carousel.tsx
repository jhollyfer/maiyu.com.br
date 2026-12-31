import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { Card } from '#/components/ui/card'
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
      className="border-b border-border pb-10 md:pb-16"
    >
      <div className="mx-auto max-w-page px-4 md:px-8">
        <Carousel
          aria-labelledby="carousel-title"
          opts={{
            align: 'start',
            dragFree: true,
            breakpoints: {
              '(prefers-reduced-motion: reduce)': { duration: 0 },
            },
          }}
        >
          <div className="mb-5 flex items-center gap-2">
            <h2 id="carousel-title" className="mr-auto text-h3 font-extrabold">
              {m.home_carousel_label()}
            </h2>
            <CarouselPrevious className="static size-11" />
            <CarouselNext className="static size-11" />
          </div>
          <CarouselContent className="-ml-4">
            {projects.map((project) => (
              <CarouselItem
                key={project.slug}
                aria-label={project.title}
                className="group/slide basis-4/5 pl-4 sm:basis-1/2 lg:basis-1/3"
              >
                <a
                  href={'#'.concat(project.slug)}
                  className="group block p-1 focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-inset"
                >
                  <Card className="gap-0 p-0">
                    <div className="aspect-[4/3] overflow-hidden bg-tint-mint p-4 group-[:nth-child(3n+2)]/slide:bg-tint-peach group-[:nth-child(3n)]/slide:bg-tint-mist sm:p-6">
                      <Picture
                        src={project.image}
                        alt={m.home_project_shot_alt({ name: project.title })}
                        width={1863}
                        height={927}
                        placement="fold"
                        style={{ objectPosition: project.focus }}
                        className="size-full object-cover shadow-header"
                      />
                    </div>
                    <div className="p-4 text-base sm:p-6">
                      <span className="block font-semibold group-hover:underline">
                        {project.title}
                      </span>
                      <span className="block text-small text-muted-foreground">
                        {localized(project.client)}
                      </span>
                    </div>
                  </Card>
                </a>
              </CarouselItem>
            ))}
          </CarouselContent>
        </Carousel>
      </div>
    </section>
  )
}
