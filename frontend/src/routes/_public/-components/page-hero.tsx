import type * as React from 'react'

import { MarkedTitle } from './marked-title'

type PageHeroProps = {
  /** The page's `h1`. */
  title: string
  /** The phrase under the title. */
  lead?: string
  /** What comes after the text: category pill, actions. */
  children?: React.ReactNode
}

/**
 * The cover of the inner pages: the title and the supporting phrase on the home's scale, over a
 * hairline. No illustration, no entrance animation (`docs/DESIGN.md` §11).
 */
export function PageHero({
  title,
  lead,
  children,
}: PageHeroProps): React.JSX.Element {
  return (
    <section data-slot="page-hero" className="px-4 pt-24 md:px-8 md:pt-28">
      <div className="mx-auto max-w-7xl rounded-3xl bg-tint-mint p-6 sm:p-10 md:p-14">
        <h1 className="max-w-[22ch] text-h2 font-bold tracking-tight text-balance md:text-h1">
          <MarkedTitle text={title} />
        </h1>
        {lead && (
          <p className="mt-6 max-w-[60ch] text-body-lg text-foreground/80">
            {lead}
          </p>
        )}
        {children && <div className="mt-8">{children}</div>}
      </div>
    </section>
  )
}
