import { z } from '../../validator.js'

/**
 * The live groups an account is in, by name (DECISIONS.md #1165): what the accounts screen shows
 * and what the groups field starts from. An archived group grants nothing and is not listed.
 */
export const AdministrationUserGroupsResponse = z.object({
  groups: z.array(
    z.object({
      id: z.uuid(),
      slug: z.string(),
      name: z.string(),
      system: z.boolean(),
    }),
  ),
})

export type AdministrationUserGroupsResponse = z.infer<
  typeof AdministrationUserGroupsResponse
>
