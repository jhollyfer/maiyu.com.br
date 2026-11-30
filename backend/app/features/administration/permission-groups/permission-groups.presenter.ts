import type { AdministrationPermissionGroupResponse } from '@maiyu/shared'

import type { PermissionGroup } from '#domain/permission-group/permission-group.entity'

/**
 * The group in the shape of the `shared/` response (`_standards/architecture.md` §10): an
 * allowlist, one field at a time. What the seed granted by default (`granted_by_default`) is the
 * seed's bookkeeping and is not on the entity, so it never leaves.
 */
export class AdministrationPermissionGroupPresenter {
  static show(group: PermissionGroup): AdministrationPermissionGroupResponse {
    const props = group.snapshot()

    return {
      id: props.id,
      slug: props.slug,
      name: props.name,
      description: props.description,
      system: props.system,
      permissions: [...props.permissions],
      createdAt: props.createdAt.toISOString(),
      updatedAt: props.updatedAt?.toISOString() ?? null,
      deletedAt: props.deletedAt?.toISOString() ?? null,
    }
  }
}
