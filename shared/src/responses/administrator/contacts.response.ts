import { CONTACT_BUDGETS } from '../../enums/contact-budget.js'
import { CONTACT_PROJECT_TYPES } from '../../enums/contact-project-type.js'
import { CONTACT_STAGES } from '../../enums/contact-stage.js'
import { LOCALES } from '../../enums/locale.js'
import { z } from '../../validator.js'
import { ResponseRule } from '../envelope.js'

/**
 * The contact as the panel reads it: the whole message, who wrote it, the phone, what they want
 * built, where it stands and the investment range, in which language and
 * whether the owner already answered (`answeredAt` filled).
 */
export const AdministratorContactShowResponse = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string(),
  phone: z.string().nullable(),
  // Null only on a message sent before the form asked these three.
  projectType: z.enum(CONTACT_PROJECT_TYPES).nullable(),
  stage: z.enum(CONTACT_STAGES).nullable(),
  budget: z.enum(CONTACT_BUDGETS).nullable(),
  message: z.string(),
  locale: z.enum(LOCALES),
  answeredAt: ResponseRule.datetime().nullable(),
  createdAt: ResponseRule.datetime(),
  updatedAt: ResponseRule.datetime().nullable(),
})

export type AdministratorContactShowResponse = z.infer<
  typeof AdministratorContactShowResponse
>

export const AdministratorContactPaginateResponse = ResponseRule.paginated(
  AdministratorContactShowResponse,
)

export type AdministratorContactPaginateResponse = z.infer<
  typeof AdministratorContactPaginateResponse
>
