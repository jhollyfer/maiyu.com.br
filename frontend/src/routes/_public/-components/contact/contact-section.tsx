import { WhatsappLogoIcon } from '@phosphor-icons/react'
import type * as React from 'react'

import { ContactLink } from '#/components/common/contact-link/contact-link'
import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { CALL_URL, CONTACT } from '#/lib/site'
import { m } from '#/paraglide/messages'
import type { ContactProjectType } from '@maiyu/shared'

import { ContactForm } from './contact-form'

/** The anchor of the "Contar o meu projeto" buttons. */
export const CONTACT_SECTION_ID = 'contato'

/**
 * A native fragment jump fires popstate and the dirty form mistakes it for an exit.
 * Only replace this document's fragment. Real departures still go through the guard.
 * _doc-lib/tanstack-router.md#guide/navigation-blocking
 * https://raw.githubusercontent.com/tanstack/router/main/docs/router/guide/navigation-blocking.md
 */
function focusContact(event: React.MouseEvent<HTMLAnchorElement>): void {
  if (
    event.defaultPrevented ||
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey
  ) {
    return
  }

  const target = document.getElementById(CONTACT_SECTION_ID)
  if (!target) return

  event.preventDefault()
  window.history.replaceState(
    window.history.state,
    '',
    event.currentTarget.hash,
  )
  target.focus({ preventScroll: true })
  target.scrollIntoView()
}

export function ContactAnchor({
  children,
  variant = 'default',
}: Readonly<{
  children: React.ReactNode
  variant?: 'default' | 'outline'
}>): React.JSX.Element {
  return (
    <a
      href={'#'.concat(CONTACT_SECTION_ID)}
      onClick={focusContact}
      className={buttonVariants({
        variant,
        size: 'lg',
        className: 'hero-action',
      })}
    >
      {children}
    </a>
  )
}

type ContactSectionProps = Readonly<{
  projectType?: ContactProjectType
}>

/**
 * The form beside the two direct channels, the same block on the home, on each service page and
 * on the contact page. The channels come from `CONTACT` (`lib/site.ts`), never written here.
 */
export function ContactSection({
  projectType,
}: ContactSectionProps): React.JSX.Element {
  return (
    <section
      id={CONTACT_SECTION_ID}
      tabIndex={-1}
      data-slot="contact-section"
      aria-labelledby="contact-section-title"
      className="scroll-mt-24 bg-tint-mist py-section"
    >
      <div className="mx-auto grid max-w-page gap-12 px-4 md:px-8 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <h2
            id="contact-section-title"
            className="section-title text-h2 font-extrabold text-balance"
          >
            {m.contact_form_title()}
          </h2>
          <p className="mt-4 max-w-[60ch] text-muted-foreground">
            {m.contact_form_lead()}
          </p>
          <div className="mt-8 flex flex-col items-start gap-3">
            <a
              href={CALL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonVariants({
                variant: 'outline',
                size: 'lg',
                className: 'hero-action',
              })}
            >
              <WhatsappLogoIcon aria-hidden="true" />
              {m.contact_form_whatsapp()}
              <span className="sr-only">{m.home_new_tab()}</span>
            </a>
            <ContactLink
              kind="email"
              value={CONTACT.email}
              variant="link"
              className="min-h-11 w-full px-0 sm:w-auto"
            >
              {CONTACT.email}
            </ContactLink>
          </div>
        </div>
        <Card className="min-w-0 p-4 text-body md:p-10 lg:col-span-8">
          <ContactForm projectType={projectType} />
        </Card>
      </div>
    </section>
  )
}
