/**
 * What the visitor wants built, as the storefront form asks it: one value per service the site
 * offers, plus `unsure` for who does not know yet. The service page marks its own value before
 * the visitor types. The label lives in the frontend's `messages/<locale>.json` and in the
 * backend's `validator/shared/fields.json` only as the field name (`_standards/typescript.md` §4).
 */
export const CONTACT_PROJECT_TYPE = {
  CUSTOM_SYSTEM: 'custom_system',
  MVP: 'mvp',
  APP: 'app',
  INTEGRATION: 'integration',
  HOSTING: 'hosting',
  AI: 'ai',
  UNSURE: 'unsure',
} as const

export type ContactProjectType =
  (typeof CONTACT_PROJECT_TYPE)[keyof typeof CONTACT_PROJECT_TYPE]

export const CONTACT_PROJECT_TYPES = Object.values(CONTACT_PROJECT_TYPE)
