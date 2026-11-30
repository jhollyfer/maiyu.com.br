import { Rule, z } from '../../validator.js'

/**
 * What `GET /lookup/users` accepts (DECISIONS.md #954): the page and a search by name only. A search
 * by e-mail would let a session probe which addresses have an account, even without returning them.
 */
export const LookupUserPaginateValidator = z.object({
  ...Rule.paginationFields(),
})

export type LookupUserPaginatePayload = z.infer<
  typeof LookupUserPaginateValidator
>
