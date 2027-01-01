import {
  EnvelopeSimpleIcon,
  MapPinIcon,
  PhoneIcon,
  WhatsappLogoIcon,
} from '@phosphor-icons/react'
import type { Icon } from '@phosphor-icons/react'
import type * as React from 'react'

import { buttonVariants } from '#/components/ui/button'
import { Card } from '#/components/ui/card'
import { CALL_URL, CONTACT } from '#/lib/site'
import { m } from '#/paraglide/messages'
import { FrequentQuestions } from '#/routes/_public/-components/landing/frequent-questions'

import { ContactForm } from '../../-components/contact/contact-form'
import { PageHero } from '../../-components/page-hero'
import { Photo } from '../../-components/photo'

type Channel = {
  icon: Icon
  title: () => string
  subtitle: () => string
  /** Each line of the channel; a missing `href` is text, not a link. */
  lines: ReadonlyArray<{ text: string; href?: string }>
}

/** The direct ways to talk to Maiyu, beside the form. */
const CHANNELS: ReadonlyArray<Channel> = [
  {
    icon: WhatsappLogoIcon,
    title: () => m.contact_page_whatsapp_title(),
    subtitle: () => m.contact_page_whatsapp_subtitle(),
    lines: [{ text: CONTACT.phone, href: CALL_URL }],
  },
  {
    icon: EnvelopeSimpleIcon,
    title: () => m.contact_page_email_title(),
    subtitle: () => m.contact_page_email_subtitle(),
    lines: [{ text: CONTACT.email, href: 'mailto:'.concat(CONTACT.email) }],
  },
  {
    icon: PhoneIcon,
    title: () => m.contact_page_phone_title(),
    subtitle: () => m.contact_page_phone_subtitle(),
    lines: [
      { text: CONTACT.phone, href: CONTACT.phoneHref },
      { text: CONTACT.secondPhone, href: CONTACT.secondPhoneHref },
    ],
  },
  {
    icon: MapPinIcon,
    title: () => m.contact_page_location_title(),
    subtitle: () => m.contact_page_location_subtitle(),
    lines: [{ text: CONTACT.street }, { text: CONTACT.district }],
  },
]

/**
 * The city introduces the page. The form comes before the direct channels on narrow screens.
 *
 * The channels come from `CONTACT`, in `lib/site.ts`, and are not written here: the footer
 * and the root JSON-LD show the same data, and three copies of the phone number
 * would diverge on the first number change.
 */
export function Contact(): React.JSX.Element {
  return (
    <>
      <PageHero
        eyebrow={m.contact_eyebrow()}
        title={m.contact_page_title()}
        lead={m.contact_page_description()}
        aside={
          <Photo
            name="town"
            ratio={4 / 3}
            sizes="(min-width: 1024px) 540px, 100vw"
            priority
            className="min-w-0 lg:col-span-6"
          />
        }
      >
        <a
          href="#contato"
          className={buttonVariants({
            size: 'lg',
            className: 'hero-action',
          })}
        >
          {m.home_hero_cta()}
        </a>
        <ul className="mt-5 flex flex-col gap-2 text-body">
          {[m.contact_page_languages(), m.contact_page_audience()].map(
            (text) => (
              <li key={text}>{text}</li>
            ),
          )}
        </ul>
      </PageHero>

      <section data-slot="contact-body" className="bg-tint-mist py-section">
        <div className="mx-auto grid max-w-page grid-cols-1 gap-8 px-4 md:px-8 lg:grid-cols-12">
          <Card
            id="contato"
            tabIndex={-1}
            className="min-w-0 scroll-mt-24 gap-0 p-4 text-body md:p-10 lg:col-span-7 lg:self-start"
          >
            <h2 className="section-title text-h2 font-extrabold">
              {m.contact_form_title()}
            </h2>
            <p className="mt-3 mb-8 max-w-[60ch] text-muted-foreground">
              {m.contact_form_lead()}
            </p>
            <ContactForm />
          </Card>

          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1 lg:col-span-5 lg:self-start">
            {CHANNELS.map((channel, index) => (
              <li key={index} className="min-w-0">
                <Card className="h-full gap-0 bg-tint-mint p-6 text-body">
                  <div className="flex items-center gap-2 text-small text-muted-foreground">
                    <channel.icon size={18} aria-hidden="true" />
                    {channel.title()}
                  </div>
                  <h2 className="mt-2 text-h4 font-medium">
                    {channel.subtitle()}
                  </h2>
                  <ul className="mt-3 space-y-1 text-body">
                    {channel.lines.map((line) => (
                      <li key={line.text}>
                        {line.href && (
                          <a
                            href={line.href}
                            className={buttonVariants({
                              variant: 'link',
                              className:
                                'h-auto min-h-11 px-0 text-base whitespace-normal underline [overflow-wrap:anywhere]',
                            })}
                          >
                            {line.text}
                          </a>
                        )}
                        {!line.href && line.text}
                      </li>
                    ))}
                  </ul>
                </Card>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <FrequentQuestions topic="contact" />
    </>
  )
}
