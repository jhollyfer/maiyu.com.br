import type * as React from 'react'

import { cn } from '#/lib/cn'
import { m } from '#/paraglide/messages'

/** The five steps every project goes through, in order (the MVP page repeats them). */
const STEPS = [
  m.process_step_1,
  m.process_step_2,
  m.process_step_3,
  m.process_step_4,
  m.process_step_5,
] as const

/** The colours of the rule and the number on the light page and on the navy band. */
const TONE = {
  false: { rule: 'border-foreground', number: 'text-headline' },
  true: { rule: 'border-on-navy/60', number: 'text-brand-green' },
} as const satisfies Record<`${boolean}`, { rule: string; number: string }>

/**
 * "Como trabalhamos": an ordered list across the whole width, a timeline in the shape of ClickSoft's: a rule over each
 * step, the big number in the accent and the step's text (never colour alone).
 */
export function ProcessSteps({
  dark = false,
}: Readonly<{ dark?: boolean }>): React.JSX.Element {
  return (
    <section
      data-slot="process-steps"
      aria-labelledby="process-title"
      className={cn('py-24 md:py-32', dark && 'bg-navy text-on-navy')}
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2 id="process-title" className="section-title text-h2 font-extrabold">
          {m.process_title()}
        </h2>
        <ol className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step, index) => (
            <li
              key={index}
              className={cn('border-t-2 pt-4', TONE[`${dark}`].rule)}
            >
              <span
                className={cn(
                  'block font-mono text-h3 font-medium tabular-nums',
                  TONE[`${dark}`].number,
                )}
              >
                {String(index + 1).padStart(2, '0')}
              </span>
              <span className="mt-2 block font-semibold">{step()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
