import type * as React from 'react'

type PageHeroProps = {
  /** The page's `h1`. */
  title: React.ReactNode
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
    <section data-slot="page-hero" className="pt-28 md:pt-36">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h1 className="max-w-[22ch] text-h2 tracking-tight text-balance md:text-h1">
          {title}
        </h1>
        {lead && (
          <p className="mt-6 max-w-[60ch] text-body-lg text-foreground/80">
            {lead}
          </p>
        )}
        {children && <div className="mt-8">{children}</div>}
        <span
          aria-hidden="true"
          className="trancado mt-12 block w-full md:mt-16"
        />
      </div>
    </section>
  )
}
