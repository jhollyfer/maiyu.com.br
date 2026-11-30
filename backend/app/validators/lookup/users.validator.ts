import { Rule, vine } from '#core/validator'
import type { Infer } from '#core/validator'

/** The account picker (DECISIONS.md #954), the pair of `shared/src/validators/lookup/users.validator.ts`. */
export const LookupUserPaginateValidator = vine.create({
  ...Rule.paginationFields(),
})

export type LookupUserPaginatePayload = Infer<
  typeof LookupUserPaginateValidator
>
