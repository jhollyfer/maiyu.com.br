/**
 * The permission groups this project is born with (`_standards/backend.md` §4.14, DECISIONS.md
 * #1050). The project's file: the sync creates it from this model when it is missing and never
 * overwrites it, because the groups are the product's. The kit reads it through
 * `SEED_PERMISSION_GROUPS` (`database/data/permission-groups.ts`) and `permission.seed.ts` creates
 * them as system groups (fixed slug).
 *
 * `permissions` is the list of slugs of `PERMISSION` the group starts with, or `'all'` for the whole
 * catalog. A default that is new reaches the existing group once on the next deploy; one the
 * administrator revoked does not come back. The name is the client's data from then on: the seed
 * never resets it. A filled-in example:
 *
 *   { slug: 'editor', name: 'Editor', permissions: [PERMISSION.NOTICES_MANAGE] },
 *   { slug: 'member', name: 'Member', permissions: [] },
 */
export const PROJECT_PERMISSION_GROUPS = [
  { slug: 'administrator', name: 'Administrator', permissions: 'all' },
] as const

/**
 * The group of whoever signs up through the project's public route; `null` is a sign-up with no
 * group (DECISIONS.md #1070). It is the slug of a group of the list above that holds a list of
 * permissions, never `'all'`: the seed refuses anything else on the deploy and the repository on
 * every sign-up, so the public route cannot hand out the whole catalog. The model has `administrator` alone, hence `null`; with the
 * example above it would be `'member'`. The kit reads it through `SignUpGroupConfig`
 * (`database/data/permission-groups.ts`). The project's sign-up use case calls
 * `PermissionRepository.joinSignUpGroup(account.id)` in the transaction that creates the account:
 * the repository takes no slug, so this constant is the only group the public route reaches.
 */
export const SIGN_UP_GROUP: string | null = null
