import { PLATFORM_ROLES } from '../../enums/platform-role.js'
import { Rule, z } from '../../validator.js'

/** Which columns the accounts listing can be sorted by, beside the validator that reads them. */
export const ADMINISTRATION_USER_SORT_COLUMNS = ['name', 'createdAt'] as const

/**
 * What `GET /administration/users` accepts in the query: the text search reads the name, the e-mail
 * and the phone, `trashed` opens the trash, and the role and the status narrow the list.
 */
export const AdministrationUserPaginateValidator = z.object({
  ...Rule.paginationFields(),
  ...Rule.trashedField(),
  platformRole: Rule.optional(z.enum(PLATFORM_ROLES)),
  status: Rule.optional(Rule.activeStatus()),
  ...Rule.sortFields(ADMINISTRATION_USER_SORT_COLUMNS),
})

/**
 * What `POST /administration/users` receives (DECISIONS.md #953). The account signs in by its
 * e-mail, its phone or both, so one of the two is required. `platformRole` is a wish: absent it is
 * `USER`, and the API refuses with `403` a role the session may not grant. There is no status: the
 * account is born active. The password is the first one, typed twice; afterwards only the owner of
 * the account changes it (`/account/profile`).
 */
export const AdministrationUserCreateValidator = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: Rule.optional(Rule.email()),
    phone: Rule.optional(Rule.phone()),
    password: Rule.password(),
    passwordConfirmation: z.string().max(32),
    platformRole: Rule.optional(z.enum(PLATFORM_ROLES)),
  })
  .refine(...Rule.confirmed())
  .superRefine((payload, context) => {
    if (payload.email !== undefined || payload.phone !== undefined) return
    // `input: undefined` makes the message the `required` of the field, like an absent value.
    context.addIssue({ code: 'custom', path: ['email'], input: undefined })
    context.addIssue({ code: 'custom', path: ['phone'], input: undefined })
  })

/**
 * What `PUT /administration/users/:id` receives: every field is optional (an absent one is "leave
 * alone") and the body carries at least one. No password: nobody changes another account's password
 * (DECISIONS.md #953). The role and the status of the session's own account are refused with `403`.
 */
export const AdministrationUserUpdateValidator = Rule.partial({
  name: z.string().trim().min(1).max(120),
  email: Rule.email(),
  phone: Rule.phone(),
  platformRole: z.enum(PLATFORM_ROLES),
  status: Rule.activeStatus(),
}).superRefine((payload, context) => {
  const changes = Object.values(payload).some((value) => value !== undefined)
  if (changes) return
  for (const path of ['email', 'name', 'phone', 'platformRole', 'status'])
    context.addIssue({ code: 'custom', path: [path], input: undefined })
})

/**
 * What `PATCH /administration/users/bulk-update` receives: the status of many accounts at once. The
 * API skips the session's own account and every account it does not outrank, and answers how many
 * changed (DECISIONS.md #955). The ceiling is `Rule.BULK_IDS_MAX`.
 */
export const AdministrationUserBulkUpdateValidator = z.object({
  ids: Rule.bulkIds(),
  status: Rule.activeStatus(),
})

export type AdministrationUserPaginatePayload = z.infer<
  typeof AdministrationUserPaginateValidator
>
export type AdministrationUserCreatePayload = z.infer<
  typeof AdministrationUserCreateValidator
>
export type AdministrationUserUpdatePayload = z.infer<
  typeof AdministrationUserUpdateValidator
>
export type AdministrationUserBulkUpdatePayload = z.infer<
  typeof AdministrationUserBulkUpdateValidator
>
