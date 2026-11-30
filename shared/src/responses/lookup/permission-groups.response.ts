import { z } from '../../validator.js'

/**
 * An item of the group picker of the accounts screen (DECISIONS.md #1225): what names a group and
 * whether the session may hand it to, or take it from, an account. `assignable` is the server's
 * answer to the grant ceiling (the session holds every permission the group grants), so the picker
 * disables the rest and never works the rule out by itself. The permissions of a group are not
 * here: they are read in `/administration/permission-groups`, by who manages groups.
 */
export const LookupPermissionGroupResponse = z.object({
  id: z.uuid(),
  slug: z.string(),
  name: z.string(),
  system: z.boolean(),
  assignable: z.boolean(),
})

export type LookupPermissionGroupResponse = z.infer<
  typeof LookupPermissionGroupResponse
>
