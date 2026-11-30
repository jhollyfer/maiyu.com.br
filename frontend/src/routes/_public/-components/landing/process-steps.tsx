import type * as React from 'react'

import { m } from '#/paraglide/messages'

/** The five steps every project goes through, in order (the MVP page repeats them). */
const STEPS = [
  m.process_step_1,
  m.process_step_2,
  m.process_step_3,
  m.process_step_4,
  m.process_step_5,
] as const

/**
 * "Como trabalhamos": an ordered list across the whole width, each step on the house's 1 px line,
 * the number in the accent and with its text (never colour alone).
 */
export function ProcessSteps(): React.JSX.Element {
  return (
    <section
      data-slot="process-steps"
      aria-labelledby="process-title"
      className="border-t border-border py-20 md:py-28"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2 id="process-title" className="text-h2">
          {m.process_title()}
        </h2>
        <ol className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step, index) => (
            <li key={index} className="border-t border-foreground pt-4">
              <span className="font-semibold text-highlight tabular-nums">
                {index + 1}.
              </span>{' '}
              <span className="font-semibold">{step()}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}
