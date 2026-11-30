import type * as React from 'react'

import { FAQ_GROUPS } from '#/lib/faq'
import { m } from '#/paraglide/messages'

import { ContactSection } from '../../-components/contact/contact-section'
import { FaqList } from '../../-components/landing/faq-list'

/**
 * Every question the site answers, in the five groups of `lib/faq.ts`: the group title on the left
 * and its questions over the rest of the width, then the form for what is not here.
 */
export function FaqPage(): React.JSX.Element {
  return (
    <>
      <section data-slot="faq-hero" className="pt-28 pb-12 md:pt-36 md:pb-16">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h1 className="text-h1 text-balance">{m.faq_page_title()}</h1>
          <p className="mt-6 max-w-[60ch] text-body-lg text-foreground/80">
            {m.faq_page_lead()}
          </p>
        </div>
      </section>
      {FAQ_GROUPS.map((group) => (
        <section
          key={group.id}
          data-slot="faq-group"
          aria-labelledby={'faq-group-'.concat(group.id)}
          className="border-t border-border py-12 md:py-16"
        >
          <div className="mx-auto grid max-w-7xl gap-6 px-4 md:px-8 lg:grid-cols-12">
            <h2
              id={'faq-group-'.concat(group.id)}
              className="text-h3 lg:col-span-4"
            >
              {group.title()}
            </h2>
            <FaqList questions={group.questions} className="lg:col-span-8" />
          </div>
        </section>
      ))}
      <section className="border-t border-border pt-12">
        <div className="mx-auto max-w-7xl px-4 md:px-8">
          <h2 className="text-h3">{m.faq_more_title()}</h2>
        </div>
      </section>
      <ContactSection />
    </>
  )
}
