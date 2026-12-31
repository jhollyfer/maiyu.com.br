import type * as React from 'react'

import { Card } from '#/components/ui/card'
import { m } from '#/paraglide/messages'

import { Photo } from '../photo'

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
      className="mx-auto max-w-page px-4 pt-6 pb-section md:px-8"
    >
      <Card className="grid items-center gap-7 bg-tint-green p-5 text-base md:grid-cols-2 md:p-8 lg:gap-14 lg:p-12">
        <Photo
          name="river"
          ratio={4 / 3}
          sizes="(min-width: 768px) 48vw, 100vw"
          className="min-w-0"
        />
        <div>
          <h2
            id="home-about-title"
            className="section-title text-h2 font-extrabold mb-5"
          >
            {m.home_about_title()}
          </h2>
          <p className="max-w-[65ch] text-body-lg">{m.home_about_p1()}</p>
          <p className="mt-4 max-w-[65ch]">{m.home_about_p2()}</p>
        </div>
      </Card>
    </section>
  )
}
