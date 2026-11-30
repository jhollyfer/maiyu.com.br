import type { AdministrationUserGroupsResponse } from '@maiyu/shared'

import type { PermissionGroup } from '#domain/permission-group/permission-group.entity'

/**
 * The groups of an account in the shape of the `shared/` response (`_standards/architecture.md`
 * §10): what the accounts screen shows of each one, an allowlist. The permissions of a group are
 * read in `/administration/permission-groups`, by who manages groups.
 */
export class AdministrationUserGroupPresenter {
  static list(
    groups: ReadonlyArray<PermissionGroup>,
  ): AdministrationUserGroupsResponse {
    return {
      groups: groups.map((group) => {
        const props = group.snapshot()

        return {
          id: props.id,
          slug: props.slug,
          name: props.name,
          system: props.system,
        }
      }),
    }
  }
}
