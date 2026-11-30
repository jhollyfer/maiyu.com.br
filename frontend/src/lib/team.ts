import dimersonPhoto from '#/assets/team/dimerson.webp'
import jhollyferPhoto from '#/assets/team/jhollyfer.webp'
import lennyPhoto from '#/assets/team/lenny.webp'
import matheusPhoto from '#/assets/team/matheus.webp'
import { m } from '#/paraglide/messages'

/**
 * Who works at Maiyu today, as the owner listed them (2026-11-30). A name goes with the role the
 * owner gave and nothing else: no people, no village, no last name he did not send.
 */
export type TeamMember = Readonly<{
  name: string
  role: () => string
  photo: string
  /** The two who lead the company: "Quem está à frente". */
  leads: boolean
}>

/** The photos are 400 by 400 (`assets/team/`), the size the `<img>` reserves. */
export const TEAM_PHOTO_SIZE = 400

export const TEAM: ReadonlyArray<TeamMember> = [
  {
    name: 'Lenny Ramos',
    role: m.team_role_ceo,
    photo: lennyPhoto,
    leads: true,
  },
  {
    name: 'Jhollyfer Rodrigues',
    role: m.team_role_cto,
    photo: jhollyferPhoto,
    leads: true,
  },
  {
    name: 'Dimerson',
    role: m.team_role_trainee,
    photo: dimersonPhoto,
    leads: false,
  },
  {
    name: 'Matheus',
    role: m.team_role_trainee,
    photo: matheusPhoto,
    leads: false,
  },
]
