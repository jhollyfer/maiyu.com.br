import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import type { FaqId } from '#/lib/faq'
import { m } from '#/paraglide/messages'

import { FaqList } from './faq-list'

type FaqSectionProps = Readonly<{
  title: string
  questions: ReadonlyArray<FaqId>
}>

/** A few questions with the link to the FAQ page: the home's three, a service page's own. */
export function FaqSection({
  title,
  questions,
}: FaqSectionProps): React.JSX.Element {
  return (
    <section
      data-slot="faq-section"
      aria-labelledby="faq-section-title"
      className="border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto grid max-w-7xl gap-8 px-4 md:px-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2 id="faq-section-title" className="text-h2 text-balance">
            {title}
          </h2>
          <Link
            to="/faq"
            className="mt-4 inline-flex min-h-11 items-center underline underline-offset-4 hover:text-highlight"
          >
            {m.home_faq_all()}
          </Link>
        </div>
        <FaqList questions={questions} className="lg:col-span-8" />
      </div>
    </section>
  )
}
