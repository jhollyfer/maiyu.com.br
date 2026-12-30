import type * as React from 'react'

import { m } from '#/paraglide/messages'

/**
 * "Quem somos": who the company is, in the owner's words ("liderada por pessoas da região; equipe
 * mista", never "empresa indígena"). The leaders, the address and the team photos left the page by
 * the owner's order; the address stays in the footer and on the contact page.
 */
export function AboutTeam(): React.JSX.Element {
  return (
    <section
      data-slot="home-about"
      aria-labelledby="home-about-title"
      className="rails bg-navy text-on-navy py-24 md:py-32"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-8 lg:grid-cols-12">
        <h2
          id="home-about-title"
          className="section-title text-h2 font-extrabold lg:col-span-4"
        >
          {m.home_about_title()}
        </h2>
        <div className="lg:col-span-8">
          <p className="max-w-[65ch] text-body-lg">{m.home_about_p1()}</p>
          <p className="mt-4 max-w-[65ch]">{m.home_about_p2()}</p>
        </div>
      </div>
    </section>
  )
}
