import type * as React from 'react'

import { Badge } from '#/components/ui/badge'
import { Card } from '#/components/ui/card'

import { MarkedTitle } from './marked-title'

type PageHeroProps = {
  slot?: 'home-hero' | 'page-hero'
  /** The page's `h1`: its last words go on the marker. */
  title: string
  /** The short label above the title. */
  eyebrow?: string
  /** The phrase under the title. */
  lead?: string
  /** What comes after the text: the buttons. */
  children?: React.ReactNode
  /** The real screens in the panel on the right (`HeroScreens`). */
  aside?: React.ReactNode
}

/**
 * The shared cover: a soft green panel with the
 * eyebrow, the title with its marker, the lead and the buttons on the left, and the real screens
 * inside the panel on the right. No entrance animation (`docs/DESIGN.md` §11).
 */
export function PageHero({
  slot = 'page-hero',
  title,
  eyebrow,
  lead,
  children,
  aside,
}: PageHeroProps): React.JSX.Element {
  return (
    <section
      data-slot={slot}
      aria-labelledby="hero-title"
      className="mx-auto max-w-page px-3 pt-24 pb-8 md:px-6 md:pt-28 md:pb-12"
    >
      <Card className="sky grid items-center gap-8 px-4 py-7 text-body ring-0 sm:p-9 lg:grid-cols-12 xl:p-14">
        <div className="min-w-0 lg:col-span-6 lg:only:col-span-10">
          {eyebrow && (
            <Badge
              variant="secondary"
              className="h-auto max-w-full bg-surface px-3 py-1 text-small whitespace-normal text-foreground"
            >
              {eyebrow}
            </Badge>
          )}
          <h1
            id="hero-title"
            className="hero-title mt-4 max-w-[20ch] text-h1 font-extrabold text-balance"
          >
            <MarkedTitle text={title} />
          </h1>
          {lead && (
            <p className="mt-4 max-w-[55ch] text-body-lg text-foreground/80">
              {lead}
            </p>
          )}
          {children && <div className="mt-6">{children}</div>}
        </div>
        {aside}
      </Card>
    </section>
  )
}
