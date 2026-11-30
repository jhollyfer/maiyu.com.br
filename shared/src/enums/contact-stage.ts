/**
 * Where the visitor's project stands: an idea still, a system for their own organization, or a
 * system that already exists and needs work.
 */
export const CONTACT_STAGE = {
  IDEA: 'idea',
  FOR_ORGANIZATION: 'for_organization',
  EXISTING_SYSTEM: 'existing_system',
} as const

export type ContactStage = (typeof CONTACT_STAGE)[keyof typeof CONTACT_STAGE]

export const CONTACT_STAGES = Object.values(CONTACT_STAGE)
