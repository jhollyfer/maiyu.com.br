import { CONTACT_BUDGETS } from '../../enums/contact-budget.js'
import { CONTACT_PROJECT_TYPES } from '../../enums/contact-project-type.js'
import { CONTACT_STAGES } from '../../enums/contact-stage.js'
import { LOCALES } from '../../enums/locale.js'
import { Rule, z } from '../../validator.js'

/**
 * The contact phone: optional, and from any country, because the visitor may write from Peru or
 * Colombia (the kit's `Rule.phone()` is the Brazilian mobile only). Digits, an optional `+` and
 * the separators people type, 8 to 30 characters (the column size), kept as typed. One flat
 * character class, so the pattern runs in linear time on any input.
 */
export const CONTACT_PHONE = {
  PATTERN: /^\+?[\d\s().-]{8,30}$/,
  MAX_LENGTH: 30,
} as const

/**
 * What `POST /storefront/contacts` receives. The ceilings are the column sizes of `contacts`:
 * a longer value would be a database 500 instead of a 422 pointing at the field.
 *
 * `phone` is optional; `projectType`, `stage` and `budget` are required, each with an answer for who
 * does not know yet where it makes sense (`unsure`), so the team reads the same three facts on
 * every message.
 *
 * `website` is the honeypot: a field the form never shows, so only a robot fills it. The
 * ceiling is a URL's, 2048, so a robot that stuffs a long value still gets the same 201 as
 * a person and never learns it was caught.
 */
export const StorefrontContactCreateValidator = z.object({
  name: z.string().trim().min(1).max(120),
  email: Rule.email(),
  phone: Rule.nullable(
    z
      .string()
      .trim()
      .max(CONTACT_PHONE.MAX_LENGTH)
      .regex(CONTACT_PHONE.PATTERN),
  ),
  projectType: z.enum(CONTACT_PROJECT_TYPES),
  stage: z.enum(CONTACT_STAGES),
  budget: z.enum(CONTACT_BUDGETS),
  message: z.string().trim().min(10).max(5000),
  locale: z.enum(LOCALES),
  website: Rule.optionalText(2048),
})

export type StorefrontContactCreatePayload = z.infer<
  typeof StorefrontContactCreateValidator
>
