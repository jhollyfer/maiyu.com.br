/**
 * The investment range the visitor has in mind, in reais. The site shows no price: the range
 * only helps the team prepare the first conversation, and `unsure` is always an answer.
 */
export const CONTACT_BUDGET = {
  UP_TO_15K: 'up_to_15k',
  FROM_15K_TO_40K: 'from_15k_to_40k',
  FROM_40K_TO_100K: 'from_40k_to_100k',
  OVER_100K: 'over_100k',
  UNSURE: 'unsure',
} as const

export type ContactBudget = (typeof CONTACT_BUDGET)[keyof typeof CONTACT_BUDGET]

export const CONTACT_BUDGETS = Object.values(CONTACT_BUDGET)
