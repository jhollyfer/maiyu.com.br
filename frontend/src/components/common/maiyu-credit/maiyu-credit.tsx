import type * as React from 'react'

import { MessageMarkup } from '#/components/common/message-markup/message-markup'
import { Picture } from '#/components/common/picture/picture'
import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

import maiyuLogo from './maiyu.png'

/**
 * The credit to whoever built the system: the Maiyu brand and name, with a link.
 *
 * Lives in `common` because every layout shows it - the site, the dashboard and the sign-in.

 * The sentence comes from one message with `{#link}` markup (`m.kit_maiyu_credit.parts()`,
 * `_doc-lib/paraglide.md#/markup`): the link text is translated with the phrase, never glued.
 * The color comes from whoever uses it (`className`): the site's footer is dark, the dashboard's
 * follows the theme.
 *
 */
export function MaiyuCredit({
  className,
  ...rest
}: React.ComponentProps<'p'>): React.JSX.Element {
  return (
    <p
      data-slot="maiyu-credit"
      {...rest}
      className={cn(
        'flex items-center justify-center gap-2 text-center',
        className,
      )}
    >
      <Picture
        src={maiyuLogo}
        alt=""
        width={20}
        height={20}
        className="size-5 shrink-0"
        placement="fold"
      />
      <span>
        <MessageMarkup
          parts={m.kit_maiyu_credit.parts()}
          tags={{
            link: ({ children }) => (
              <a
                href="https://maiyu.com.br"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline-offset-4 hover:underline"
              >
                {children}
              </a>
            ),
          }}
        />
      </span>
    </p>
  )
}
