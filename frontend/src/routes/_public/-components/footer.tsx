import { ArrowUpIcon, ArrowUpRightIcon } from '@phosphor-icons/react'
import { Link } from '@tanstack/react-router'
import type * as React from 'react'

import { BrandMark } from '#/components/common/brand-mark/brand-mark'
import { ContactLink } from '#/components/common/contact-link/contact-link'
import { MaiyuCredit } from '#/components/common/maiyu-credit/maiyu-credit'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/cn'
import { CONTACT, SOCIALS } from '#/lib/site'
import { m } from '#/paraglide/messages'

import { FOOTER_NAVIGATION } from './menu'
import { navLinkVariants } from './nav-link'

/**
 * The footer: a hairline as the top, four columns separated by lines, the credit and a text
 * link back to the top. No giant signature and no colored button (`docs/DESIGN.md` §7): the
 * logo and the line of text already sign the page.
 */
export function Footer(): React.JSX.Element {
  return (
    <footer data-slot="site-footer" className="relative pt-20">
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <div className="grid grid-cols-1 border-y border-border md:grid-cols-2 md:gap-x-8 lg:grid-cols-4 lg:gap-x-0 lg:divide-x lg:divide-border">
          <div className="border-b border-border py-8 lg:border-b-0 lg:px-8 lg:first:pl-0">
            <BrandMark className="mb-5" />
            <p className="max-w-xs text-body-lg leading-snug text-foreground/85">
              {m.footer_tagline()}
            </p>
          </div>

          <div className="border-b border-border py-8 lg:border-b-0 lg:px-8 lg:first:pl-0">
            <p className="mb-4 text-small text-muted-foreground">
              {m.footer_navigation()}
            </p>
            <ul>
              {FOOTER_NAVIGATION.map((link) => (
                <li key={link.to}>
                  <Link
                    to={link.to}
                    className={navLinkVariants({ tone: 'footer' })}
                  >
                    {link.label()}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div className="border-b border-border py-8 lg:border-b-0 lg:px-8 lg:first:pl-0">
            <p className="mb-4 text-small text-muted-foreground">
              {m.footer_social()}
            </p>
            <ul>
              {SOCIALS.map((social) => (
                <li key={social.name}>
                  <a
                    href={social.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={navLinkVariants({ tone: 'footer' })}
                  >
                    {social.name}
                    <ArrowUpRightIcon size={13} />
                  </a>
                </li>
              ))}
            </ul>
          </div>

          <div className="py-8 lg:px-8 lg:last:pr-0">
            <p className="mb-4 text-small text-muted-foreground">
              {m.footer_contact()}
            </p>
            <ul className="text-body text-foreground/70">
              <li className="py-2">{CONTACT.street}</li>
              <li className="py-2">{CONTACT.district}</li>
              {/*
               * The contact column is 176px wide at 768px, narrower than the e-mail at
               * `text-body`: the button's `whitespace-nowrap` would push the page sideways,
               * so here the link wraps (`overflow-wrap: anywhere`) and grows in height.
               */}
              <li>
                <ContactLink
                  kind="email"
                  value={CONTACT.email}
                  className={cn(
                    navLinkVariants({ tone: 'footer' }),
                    'h-auto text-left whitespace-normal [overflow-wrap:anywhere]',
                  )}
                />
              </li>
              <li>
                <ContactLink
                  kind="phone"
                  value={CONTACT.phone}
                  className={cn(
                    navLinkVariants({ tone: 'footer' }),
                    'h-auto text-left whitespace-normal [overflow-wrap:anywhere]',
                  )}
                />
              </li>
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-4 py-10 md:flex-row md:items-center">
          <MaiyuCredit className="text-small text-foreground/70" />
          <Button
            type="button"
            variant="link"
            onClick={() => window.scrollTo({ top: 0 })}
            className="px-0"
          >
            {m.footer_back_to_top()}
            <ArrowUpIcon aria-hidden="true" />
          </Button>
        </div>
      </div>
    </footer>
  )
}
