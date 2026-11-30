import type { Actor, LookupPermissionGroupResponse } from '@maiyu/shared'

import type { PermissionGroup } from '#domain/permission-group/permission-group.entity'

/**
 * A group in the shape the picker of the accounts screen reads (`_standards/architecture.md` §10,
 * DECISIONS.md #1225): an allowlist with the name and the ceiling's answer for `actor`. What the
 * group grants is left out: the picker is read by who holds `USERS_MANAGE`, and the permissions of
 * a group are of who manages groups.
 */
export class LookupPermissionGroupPresenter {
  static show(
    group: PermissionGroup,
    actor: Actor,
  ): LookupPermissionGroupResponse {
    const props = group.snapshot()

    return {
      id: props.id,
      slug: props.slug,
      name: props.name,
      system: props.system,
      assignable: group.grantableBy(actor).isRight(),
    }
  }
}
