import type * as React from 'react'

import { Picture } from '#/components/common/picture/picture'
import { CONTACT } from '#/lib/site'
import { TEAM, TEAM_PHOTO_SIZE } from '#/lib/team'
import { m } from '#/paraglide/messages'

const LEADS = TEAM.filter((member) => member.leads)

/**
 * "Quem somos": who the company is, in the owner's words ("liderada por pessoas da região; equipe mista",
 * never "empresa indígena"), who leads it and the team with photo, name and the role the owner gave.
 */
export function AboutTeam(): React.JSX.Element {
  return (
    <section
      data-slot="home-about"
      aria-labelledby="home-about-title"
      className="py-16 md:py-24"
    >
      <div className="mx-auto grid max-w-7xl gap-10 px-4 md:px-8 lg:grid-cols-12">
        <h2 id="home-about-title" className="text-h2 font-bold lg:col-span-4">
          {m.home_about_title()}
        </h2>
        <div className="lg:col-span-8">
          <p className="max-w-[65ch] text-body-lg">{m.home_about_p1()}</p>
          <p className="mt-4 max-w-[65ch]">{m.home_about_p2()}</p>
          <dl className="mt-8 grid gap-4 sm:grid-cols-[auto_1fr] sm:gap-x-8">
            <dt className="font-semibold">{m.home_about_leaders()}</dt>
            <dd>
              {LEADS.map((member) => `${member.name}, ${member.role()}`).join(
                ' · ',
              )}
            </dd>
            <dt className="font-semibold">{m.home_about_address()}</dt>
            <dd>
              {CONTACT.street}, {CONTACT.district}
            </dd>
          </dl>

          <h3 className="mt-12 text-h4">{m.home_about_team()}</h3>
          <ul className="mt-6 grid grid-cols-2 gap-6 md:grid-cols-4">
            {TEAM.map((member) => (
              <li key={member.name}>
                <Picture
                  src={member.photo}
                  alt={m.team_photo_alt({ name: member.name })}
                  width={TEAM_PHOTO_SIZE}
                  height={TEAM_PHOTO_SIZE}
                  placement="fold"
                  className="aspect-square h-auto w-full rounded-2xl border border-border object-cover"
                />
                <p className="mt-3 font-semibold">{member.name}</p>
                <p className="text-small text-muted-foreground">
                  {member.role()}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
