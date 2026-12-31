import { WhatsappLogoIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { CALL_URL } from '#/lib/site'
import { m } from '#/paraglide/messages'

/**
 * The closing band of a page, as on ClickSoft's blog: one question, the main action and the
 * direct channel. It points to the contact page; the form itself lives there.
 */
export function ClosingCta(): React.JSX.Element {
  return (
    <section
      data-slot="closing-cta"
      aria-labelledby="closing-cta-title"
      className="bg-tint-green py-section"
    >
      <div className="mx-auto max-w-page px-4 md:px-8">
        <h2
          id="closing-cta-title"
          className="max-w-[18ch] section-title text-h2 font-extrabold text-balance"
        >
          {m.closing_cta_title()}
        </h2>
        <p className="mt-4 max-w-[60ch] text-body-lg text-foreground/80">
          {m.closing_cta_lead()}
        </p>
        <div className="mt-8 flex flex-col items-center gap-1 sm:flex-row sm:flex-wrap sm:gap-4">
          <Link
            to="/contact"
            className={buttonVariants({ size: 'lg', className: 'hero-action' })}
          >
            {m.home_hero_cta()}
          </Link>
          <a
            href={CALL_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="hero-action inline-flex items-center justify-center gap-2 font-semibold underline underline-offset-4 hover:text-primary"
          >
            <WhatsappLogoIcon aria-hidden="true" />
            {m.contact_form_whatsapp()}
            <span className="sr-only">{m.home_new_tab()}</span>
          </a>
        </div>
      </div>
    </section>
  )
}
