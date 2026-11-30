import { PLATFORM_ROLES } from '../../enums/platform-role.js'
import { USER_ROLES } from '../../enums/user-role.js'
import { z } from '../../validator.js'
import { StoragesFileShowResponse } from '../storages/files.response.js'

/**
 * The account of the session as the API returns it (DECISIONS.md #413): an allowlist, so the
 * password and its hash are not a field here. `GET` and `PUT /account/profile` answer with it.
 * `avatar` is the profile photo with its signed read URL, `null` when the account has none.
 *
 * `tenant` is the session's active membership, the same `{ id, role }` the `actor` carries and
 * `null` when the account has none or has several and picked none: with `platformRole` it is the
 * whole `AreaAccount` that the panel's route guard reads, so the guard needs one query and not
 * the profile plus the tenants list (DECISIONS.md #491).
 *
 * `capabilities` is what the account may do (DECISIONS.md #1050, #1200): the permissions of its
 * groups, already resolved by the server on this request, the same list the `actor` carries. The
 * client only reads it and never recomputes it (`_standards/frontend.md` §3.4). `isPlatformOwner`
 * is the one bypass, the same on both sides: the owner of the house passes without the permission.
 * They sit beside `platformRole` and `tenant`, which leave with the batch that removes the tenant.
 *
 * Both have a default (DECISIONS.md #1202): a backend deployed before this contract answers without
 * them, and the profile still parses as an account with no permission that is not the owner, so the
 * areas by role keep opening. Without the default the answer would be an `INVALID_RESPONSE` and the
 * whole panel would fall while the two apps are not on the same version. The parsed type keeps both
 * required; the default leaves with the tenant.
 *
 * `capabilities` is a list of texts, not of the catalog's enum (DECISIONS.md #1202): the catalog
 * grows, and a backend deployed before the panel sends a slug the published panel does not know yet
 * (the owner receives the whole catalog). An enum would refuse the whole answer for that; a text the
 * panel does not know is a permission it never asks for (`AreaCapability.can` takes a `Permission`),
 * so it is ignored. No `transform` filters the list: the response schema is published through
 * `z.toJSONSchema`, which cannot represent one (_doc-lib/zod.md#json-schema,
 * https://zod.dev/json-schema).
 */
export const AccountProfileShowResponse = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  platformRole: z.enum(PLATFORM_ROLES),
  avatar: StoragesFileShowResponse.nullable(),
  tenant: z.object({ id: z.uuid(), role: z.enum(USER_ROLES) }).nullable(),
  capabilities: z.array(z.string()).default([]),
  isPlatformOwner: z.boolean().default(false),
})

/**
 * What `PUT /account/profile` answers: the profile plus the e-mail that now waits for its
 * confirmation (`null` when the body asked for no e-mail change). The `email` of the profile is
 * still the old one until the token is confirmed.
 */
export const AccountProfileUpdateResponse = AccountProfileShowResponse.extend({
  pendingEmail: z.string().nullable(),
})

export type AccountProfileShowResponse = z.infer<
  typeof AccountProfileShowResponse
>

export type AccountProfileUpdateResponse = z.infer<
  typeof AccountProfileUpdateResponse
>
