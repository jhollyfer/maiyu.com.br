import type * as React from 'react'

import { MarkedTitle } from './marked-title'

type PageHeroProps = {
  /** The page's `h1`: its last words go on the marker. */
  title: string
  /** The small line with the dot, above the title. */
  eyebrow?: string
  /** The phrase under the title. */
  lead?: string
  /** What comes after the text: the buttons. */
  children?: React.ReactNode
  /** The real screens that leave the panel on the right (`HeroScreens`). */
  aside?: React.ReactNode
}

/**
 * The cover of the inner pages, in the shape of the home's: a soft green panel with the dotted
 * eyebrow, the title with its marker, the lead and the buttons on the left, and the real screens
 * leaving the panel on the right. No entrance animation (`docs/DESIGN.md` §11).
 */
export function PageHero({
  title,
  eyebrow,
  lead,
  children,
  aside,
}: PageHeroProps): React.JSX.Element {
  return (
    <section
      data-slot="page-hero"
      className="px-4 pt-24 pb-12 md:px-8 md:pt-28 md:pb-16"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-8 overflow-hidden rounded-panel sky px-4 py-7 sm:p-9 xl:p-14 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-6 lg:only:col-span-10">
          {eyebrow && (
            <p className="flex items-center gap-2 text-small font-semibold text-foreground">
              <span
                aria-hidden="true"
                className="size-2 rounded-full bg-primary"
              />
              {eyebrow}
            </p>
          )}
          <h1 className="hero-title mt-4 max-w-[20ch] text-h2 font-extrabold text-balance md:text-h1">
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
      </div>
    </section>
  )
}
