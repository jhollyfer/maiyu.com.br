import type * as React from 'react'

import { Card } from '#/components/ui/card'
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
  true: { rule: 'border-on-navy/60', number: 'text-primary' },
} as const satisfies Record<`${boolean}`, { rule: string; number: string }>

/**
 * "Como trabalhamos": an ordered list across the whole width, a timeline in the shape of ClickSoft's: a rule over each
 * step, the big number in the accent and the step's text (never colour alone).
 */
export function ProcessSteps({
  dark = false,
}: Readonly<{ dark?: boolean }>): React.JSX.Element {
  const steps = (
    <>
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
    </>
  )

  return (
    <section
      data-slot="process-steps"
      aria-labelledby="process-title"
      className={cn(
        'mx-auto max-w-page px-4 pb-section md:px-8',
        !dark && 'pt-section',
      )}
    >
      {dark && (
        <Card className="gap-0 bg-navy p-6 text-base text-on-navy ring-0 md:p-10 xl:p-14">
          {steps}
        </Card>
      )}
      {!dark && steps}
    </section>
  )
}
