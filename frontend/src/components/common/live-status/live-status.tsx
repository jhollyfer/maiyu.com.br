import type * as React from 'react'

import { cn } from '#/lib/cn'

type LiveStatusProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /**
   * The sentence to announce, already in the locale (`m.*()`). A change of text is read out; an empty
   * or absent one is silent. It is data and not `children`: the region stays mounted while the text
   * changes, which is what makes a screen reader announce it.
   */
  readonly message?: string
  /** Draw the text. By default the region is `sr-only`: the screen shows the change some other way. */
  readonly visible?: boolean
}

/**
 * A polite live region for real-time screens (`frontend.md` §10.1, `DECISIONS.md` #829): an order that
 * arrived, a status that changed, a connection that came back. `role="status"` with `aria-live="polite"`
 * waits for the reader to finish before it speaks, and `aria-atomic` reads the whole sentence, not the
 * diff (_doc-lib/ARIA live regions, https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role).
 *
 * It is also the text half of a sound alert: whoever plays a sound on arrival renders the same event
 * here, because a sound alone does not reach a deaf user nor someone with the volume down.
 *
 * One region per screen, mounted from the first render: a region created together with its text is
 * often not announced.
 */
export function LiveStatus({
  message = '',
  visible = false,
  className,
  ...props
}: LiveStatusProps): React.JSX.Element {
  return (
    <div
      data-slot="live-status"
      role="status"
      aria-live="polite"
      aria-atomic="true"
      className={cn(!visible && 'sr-only', className)}
      {...props}
    >
      {message}
    </div>
  )
}
