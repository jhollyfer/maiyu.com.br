import {
  PERMISSIONS,
  PLATFORM_ROLE,
  type Actor,
  type Permission,
} from '@maiyu/shared'

import { PermissionGroup } from '#domain/permission-group/permission-group.entity'
import type { PermissionGroupRepository } from '#repositories/permission-group/permission-group.repository'
import { rightOf } from '#tests/either-fixtures'

/** What a spec says of a group it arranges; the rest is derived. */
type GroupSeed = {
  readonly system?: boolean
  readonly archived?: boolean
  readonly name?: string
}

/**
 * The arrangements of the unit specs of the permission groups (DECISIONS.md #1165): the session
 * that manages and the groups in the in-memory repository. A class with statics: a kit fixture has
 * a home like any other function (`_standards/typescript.md` §6).
 */
export class PermissionGroupUnitFixtures {
  static readonly MANAGER_ID = 'a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d'
  static readonly MISSING_ID = '9f8e7d6c-5b4a-4c3d-8e2f-1a0b9c8d7e6f'
  static readonly NOW = new Date('2026-11-29T12:00:00.000Z')

  private static sequence = 0

  /** A session that holds `permissions` and is not the platform owner. */
  static manager(permissions: ReadonlyArray<Permission>): Actor {
    return {
      id: PermissionGroupUnitFixtures.MANAGER_ID,
      email: 'manager@mail.com',
      phone: null,
      platformRole: PLATFORM_ROLE.USER,
      tenant: null,
      avatarId: null,
      permissions: [...permissions],
    }
  }

  /**
   * A session that holds `permissions` through a group of its own in the repository: what a use
   * case that reads the capability again under the lock sees (DECISIONS.md #1169).
   */
  static async managing(
    repository: PermissionGroupRepository,
    permissions: ReadonlyArray<Permission>,
  ): Promise<Actor> {
    const actor = PermissionGroupUnitFixtures.manager(permissions)
    await repository.assign(actor.id, [
      ...(await repository.heldBy(actor.id)),
      await PermissionGroupUnitFixtures.group(repository, permissions),
    ])

    return actor
  }

  /** The platform owner: the whole catalog, whatever its groups. */
  static owner(): Actor {
    return {
      ...PermissionGroupUnitFixtures.manager(PERMISSIONS),
      platformRole: PLATFORM_ROLE.OWNER,
    }
  }

  /** Saves a group in the repository: live and the client's unless the seed says otherwise. */
  static async group(
    repository: PermissionGroupRepository,
    permissions: ReadonlyArray<Permission>,
    seed: GroupSeed = {},
  ): Promise<PermissionGroup> {
    PermissionGroupUnitFixtures.sequence += 1
    const sequence = PermissionGroupUnitFixtures.sequence
    let deletedAt: Date | null = null
    if (seed.archived) deletedAt = PermissionGroupUnitFixtures.NOW
    const group = PermissionGroup.restore({
      id: `11111111-1111-4111-8111-${String(sequence).padStart(12, '0')}`,
      slug: `group-${sequence}`,
      name: seed.name ?? `Group ${sequence}`,
      description: null,
      system: seed.system ?? false,
      permissions,
      createdAt: PermissionGroupUnitFixtures.NOW,
      updatedAt: PermissionGroupUnitFixtures.NOW,
      deletedAt,
    })
    rightOf(await repository.save(group))

    return group
  }
}
