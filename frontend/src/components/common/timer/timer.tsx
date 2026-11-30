import type * as React from 'react'

import { ClockFormat } from '#/lib/clock-format'
import { cn } from '#/lib/cn'

type TimerProps = Omit<React.ComponentProps<'time'>, 'children'> & {
  /** The elapsed (or remaining) time in whole seconds. The screen owns the clock and ticks this prop. */
  readonly seconds: number
  /** What the clock counts, in the locale ("Tempo de preparo"): the accessible name. */
  readonly label: string
}

/**
 * A running clock for real-time screens (`frontend.md` §10.1, `DECISIONS.md` #829): `role="timer"` is
 * a live region whose implicit `aria-live` is `off`, so it names the clock without reading every tick
 * (_doc-lib/ARIA timer role, https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/timer_role).
 * An event worth hearing (the time ran out) goes to a `LiveStatus`, never to this.
 *
 * It is a `<time>` with an ISO 8601 duration in `dateTime`, and `tabular-nums` keeps the digits from
 * jittering as they change.
 */
export function Timer({
  seconds,
  label,
  className,
  ...props
}: TimerProps): React.JSX.Element {
  const whole = Math.max(0, Math.floor(seconds))

  return (
    <time
      data-slot="timer"
      role="timer"
      aria-label={label}
      dateTime={`PT${whole}S`}
      className={cn('tabular-nums', className)}
      {...props}
    >
      {ClockFormat.duration(whole)}
    </time>
  )
}
