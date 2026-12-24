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
 * "Como trabalhamos": an ordered list across the whole width, a timeline in the shape of ClickSoft's: a rule over each
 * step, the big number in the accent and the step's text (never colour alone).
 */
export function ProcessSteps(): React.JSX.Element {
  return (
    <section
      data-slot="process-steps"
      aria-labelledby="process-title"
      className="py-16 md:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 md:px-8">
        <h2 id="process-title" className="text-h2 font-bold">
          {m.process_title()}
        </h2>
        <ol className="mt-10 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-5">
          {STEPS.map((step, index) => (
            <li key={index} className="border-t-2 border-foreground pt-4">
              <span className="block text-h3 font-bold text-highlight tabular-nums">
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
