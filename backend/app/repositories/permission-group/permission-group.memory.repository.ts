import {
  left,
  right,
  type Either,
  type Paginated,
  type TrashedMode,
} from '@maiyu/shared'

import {
  PermissionGroupRepository,
  type PermissionGroupListCriteria,
} from './permission-group.repository.ts'

import MemoryRows from '#core/memory-rows'
import {
  PermissionGroup,
  type PermissionGroupProps,
} from '#domain/permission-group/permission-group.entity'
import type { PermissionGroupSlugTaken } from '#domain/permission-group/permission-group.errors'

/**
 * The permission groups in memory, for the unit test. It honors the contract of
 * `PermissionGroupLucidRepository` (the same spec runs on both): only a live group holds its slug,
 * an archived group is not held but keeps its members, and deleting a group takes its memberships.
 */
export class PermissionGroupMemoryRepository extends PermissionGroupRepository {
  private readonly rows = new Map<string, PermissionGroupProps>()
  private readonly memberships = new Map<string, Set<string>>()

  paginate(
    criteria: PermissionGroupListCriteria,
  ): Promise<Paginated<PermissionGroup>> {
    const rows = [...this.rows.values()].filter(
      (row) =>
        MemoryRows.inTrash(row, criteria.trashed) &&
        MemoryRows.contains([row.name, row.slug], criteria.search),
    )

    return Promise.resolve(
      MemoryRows.page(rows, criteria, {
        sortValue: (row) => row[criteria.sort],
        toItem: (row) => PermissionGroup.restore(MemoryRows.copy(row)),
      }),
    )
  }

  findById(id: string): Promise<PermissionGroup | null> {
    return Promise.resolve(this.read(id))
  }

  findWritable(
    id: string,
    trashed: TrashedMode,
  ): Promise<PermissionGroup | null> {
    return Promise.resolve(this.read(id, trashed))
  }

  findManyWritable(ids: ReadonlyArray<string>): Promise<PermissionGroup[]> {
    return Promise.resolve(
      [...new Set(ids)].flatMap((id) => {
        const group = this.read(id)
        if (!group) return []

        return [group]
      }),
    )
  }

  /**
   * Nothing to lock: the unit specs run one use case at a time, and `MemoryUnitOfWork` only
   * executes. The serialization itself is the Lucid repository's, proved against Postgres.
   */
  lockForChange(): Promise<void> {
    return Promise.resolve()
  }

  heldBy(userId: string): Promise<PermissionGroup[]> {
    const held = [...(this.memberships.get(userId) ?? [])].flatMap((id) => {
      const group = this.read(id)
      if (!group) return []

      return [group]
    })

    return Promise.resolve(
      held.toSorted((one, other) => {
        const [first, second] = [one.snapshot(), other.snapshot()]

        return (
          first.name.localeCompare(second.name) ||
          first.id.localeCompare(second.id)
        )
      }),
    )
  }

  save(
    group: PermissionGroup,
  ): Promise<Either<PermissionGroupSlugTaken, void>> {
    const props = group.snapshot()
    const taken = [...this.rows.values()].some(
      (row) =>
        row.id !== props.id &&
        row.slug === props.slug &&
        row.deletedAt === null &&
        props.deletedAt === null,
    )
    if (taken)
      return Promise.resolve(left({ code: 'PERMISSION_GROUP_SLUG_TAKEN' }))

    this.rows.set(props.id, MemoryRows.copy(props))

    return Promise.resolve(right(undefined))
  }

  delete(group: PermissionGroup): Promise<boolean> {
    for (const groups of this.memberships.values()) groups.delete(group.id)

    return Promise.resolve(this.rows.delete(group.id))
  }

  assign(
    userId: string,
    groups: ReadonlyArray<PermissionGroup>,
  ): Promise<void> {
    const paused = [...(this.memberships.get(userId) ?? [])].filter(
      (id) => this.rows.get(id)?.deletedAt !== null,
    )
    this.memberships.set(
      userId,
      new Set([...paused, ...groups.map((group) => group.id)]),
    )

    return Promise.resolve()
  }

  private read(id: string, trashed?: TrashedMode): PermissionGroup | null {
    const row = this.rows.get(id)
    if (!row || !MemoryRows.inTrash(row, trashed)) return null

    return PermissionGroup.restore(MemoryRows.copy(row))
  }
}
