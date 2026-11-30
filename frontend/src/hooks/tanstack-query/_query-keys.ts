// --- optional: painel ---
import { accountKeys } from '#/integrations/tanstack-query/queries/account'
// --- end optional ---
import { KeyFamilies } from '#/integrations/tanstack-query/query-key-factory'

/**
 * The project's single key factory (`_standards/frontend.md` §2.1), one section per backend module.
 * It is the project's file (KIT.md §3.4): the sync creates this skeleton when it is missing and
 * never overwrites it. The kit's own keys are re-exported, never rewritten (`accountKeys`,
 * DECISIONS.md #491); the project's come from `resourceKeys` of `query-key-factory.ts`, one shape for all:
 *
 * ```ts
 * const panelResource = resourceKeys<ListSearch>()
 * administrator: { posts: panelResource('administrator', 'posts') },
 * ```
 */
export const queryKeys = {
  // --- optional: painel ---
  account: accountKeys,
  // --- end optional ---
}

/**
 * The invalidation map (`KeyFamilies`): each family by the name a screen asks for, and who depends
 * on whom. The kit reads it by this name (`integrations/tanstack-query/invalidate.ts`): a write names
 * the resource (`invalidate: 'administrator.posts'` in `useResourceForm`, `resource` in
 * `useArchiveActions`, `useInvalidate()`) and the map resolves its family and its dependents'. The
 * names here are the `Resource` type, so a misspelled one does not compile, and the `Record` makes
 * a family without its dependents line fail to compile (`_standards/frontend.md` §2.3,
 * DECISIONS.md #1090).
 */
export const keyFamilies = new KeyFamilies(
  {
    // --- optional: painel ---
    account: queryKeys.account.all,
    // --- end optional ---
  },
  {
    // --- optional: painel ---
    account: [],
    // --- end optional ---
  },
)
