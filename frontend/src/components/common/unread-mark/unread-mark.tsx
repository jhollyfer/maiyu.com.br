import type * as React from 'react'

import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

type UnreadMarkProps = {
  readonly className?: string
}

/**
 * The small dot that says a message was not opened yet.
 *
 * Quiet on purpose: a filled dot beside the name, and the font weight of the text next to it
 * does the rest. The theme color is a highlight here, not a button. The
 * dot is `aria-hidden` and the text for assistive technology is the `sr-only` one, because a
 * colored circle carries no meaning for a screen reader.
 */
export function UnreadMark({ className }: UnreadMarkProps): React.JSX.Element {
  return (
    <>
      <span
        aria-hidden="true"
        data-slot="unread-mark"
        className={cn('size-2 shrink-0 rounded-full bg-primary', className)}
      />
      <span className="sr-only">{m.kit_unread()}</span>
    </>
  )
}
