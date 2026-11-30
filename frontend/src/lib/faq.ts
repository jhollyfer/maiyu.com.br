import { m } from '#/paraglide/messages'

/**
 * The questions the site answers, each written once: the FAQ page groups them, the home shows three
 * and each service page picks its own. Every answer is a fact the owner gave (`docs/DECISIONS.md`,
 * LP de serviços); a question still without an answer does not enter.
 *
 * Functions and not text: the Paraglide message is read at render time, in the visitor's language.
 */
export const FAQ = {
  languages: { question: m.faq_languages_q, answer: m.faq_languages_a },
  location: { question: m.faq_location_q, answer: m.faq_location_a },
  team: { question: m.faq_team_q, answer: m.faq_team_a },
  start: { question: m.faq_start_q, answer: m.faq_start_a },
  mvpTime: { question: m.faq_mvp_time_q, answer: m.faq_mvp_time_a },
  price: { question: m.faq_price_q, answer: m.faq_price_a },
  code: { question: m.faq_code_q, answer: m.faq_code_a },
  maintenance: { question: m.faq_maintenance_q, answer: m.faq_maintenance_a },
  hosting: { question: m.faq_hosting_q, answer: m.faq_hosting_a },
  tech: { question: m.faq_tech_q, answer: m.faq_tech_a },
  ai: { question: m.faq_ai_q, answer: m.faq_ai_a },
} as const satisfies Record<
  string,
  Readonly<{ question: () => string; answer: () => string }>
>

export type FaqId = keyof typeof FAQ

export type FaqGroup = Readonly<{
  id: string
  title: () => string
  questions: ReadonlyArray<FaqId>
}>

/** The FAQ page, in the order a visitor asks: who, how long, how much, what after, with what. */
export const FAQ_GROUPS: ReadonlyArray<FaqGroup> = [
  {
    id: 'about',
    title: m.faq_group_about,
    questions: ['languages', 'location', 'team'],
  },
  {
    id: 'process',
    title: m.faq_group_process,
    questions: ['start', 'mvpTime'],
  },
  { id: 'price', title: m.faq_group_price, questions: ['price'] },
  {
    id: 'code',
    title: m.faq_group_code,
    questions: ['code', 'maintenance', 'hosting'],
  },
  { id: 'tech', title: m.faq_group_tech, questions: ['tech', 'ai'] },
]

/** The three the home shows, with the link to the page. */
export const HOME_FAQ: ReadonlyArray<FaqId> = ['languages', 'mvpTime', 'price']
