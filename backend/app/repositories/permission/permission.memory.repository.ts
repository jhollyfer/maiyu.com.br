import { PermissionCatalog, type Permission } from '@maiyu/shared'

import {
  PermissionRepository,
  type SeededGroupRead,
  type SystemGroupInput,
} from './permission.repository.ts'

import { SignUpGroupConfig } from '#database/data/permission-groups'
import { PermissionGroup } from '#domain/permission-group/permission-group.entity'

/** A group in memory: what the Lucid repository keeps in `permission_groups` and its grants. */
type StoredGroup = {
  readonly id: string
  readonly slug: string
  readonly name: string
  readonly system: boolean
  readonly permissions: Set<string>
  readonly grantedByDefault: Set<string>
  archived: boolean
}

/** An account the `owner:grant` reaches: the e-mail and whether it is the platform owner. */
type StoredAccount = {
  readonly email: string
  readonly deleted: boolean
  owner: boolean
}

/**
 * The permissions and groups in memory, for the unit test. It honors the contract of
 * `PermissionLucidRepository`: the capability is the union of the live groups, the catalog sync
 * refuses to drop a slug still granted, a default is marked once, and only a live group holds its
 * slug. The arrangements (`withGroup`, `join`, `withAccount`) and the reads (`catalog`, `group`,
 * `grantsOf`) are the test's.
 */
export class PermissionMemoryRepository extends PermissionRepository {
  private readonly slugs = new Set<string>()
  private readonly groups: StoredGroup[] = []
  private readonly memberships = new Map<string, Set<string>>()
  private readonly accounts = new Map<string, StoredAccount>()
  private sequence = 0

  /** No sign-up group unless the test hands one: the double never reads the project's list. */
  constructor(
    private readonly signUp: SignUpGroupConfig = new SignUpGroupConfig(
      null,
      [],
    ),
  ) {
    super()
  }

  /** Test arrangement: a group, the seed's or not, with its grants and what it granted by default. */
  withGroup(input: {
    readonly slug: string
    readonly system?: boolean
    readonly permissions?: ReadonlyArray<string>
    readonly grantedByDefault?: ReadonlyArray<string>
    readonly archived?: boolean
  }): string {
    return this.store({
      slug: input.slug,
      name: input.slug,
      system: input.system ?? false,
      permissions: input.permissions ?? [],
      grantedByDefault: input.grantedByDefault ?? [],
      archived: input.archived ?? false,
    })
  }

  /** Test arrangement: puts the account in the group. */
  join(userId: string, groupId: string): this {
    const groups = this.memberships.get(userId) ?? new Set<string>()
    groups.add(groupId)
    this.memberships.set(userId, groups)
    return this
  }

  /** Test arrangement: an account by e-mail, for `grantOwner`. */
  withAccount(
    email: string,
    options: { readonly deleted?: boolean } = {},
  ): this {
    this.accounts.set(email.toLowerCase(), {
      email,
      deleted: options.deleted ?? false,
      owner: false,
    })
    return this
  }

  /** Test arrangement: archives the group, as the groups screen would. */
  archive(groupId: string): this {
    const group = this.find(groupId)
    if (group) group.archived = true
    return this
  }

  /** Test arrangement: revokes a permission from the group, as the administrator would. */
  revoke(groupId: string, permission: Permission): this {
    this.find(groupId)?.permissions.delete(permission)
    return this
  }

  /** The catalog table, sorted. */
  catalog(): string[] {
    return [...this.slugs].toSorted()
  }

  /** The live group with this slug: its grants and its mark, sorted. */
  group(slug: string): {
    readonly system: boolean
    readonly permissions: string[]
    readonly grantedByDefault: string[]
  } | null {
    const group = this.live(slug)
    if (!group) return null

    return {
      system: group.system,
      permissions: [...group.permissions].toSorted(),
      grantedByDefault: [...group.grantedByDefault].toSorted(),
    }
  }

  /** The grants of the group with this id, live or archived, sorted: what the seed must not touch. */
  grantsOf(groupId: string): string[] {
    return [...(this.find(groupId)?.permissions ?? [])].toSorted()
  }

  /** How many groups have this slug, live or archived: a seed run twice must not add one. */
  groupCount(slug: string): number {
    return this.groups.filter((group) => group.slug === slug).length
  }

  /** Whether the account with this e-mail is the platform owner. */
  isOwner(email: string): boolean {
    return this.accounts.get(email.toLowerCase())?.owner ?? false
  }

  slugsOf(userId: string): Promise<Permission[]> {
    const granted = new Set<string>()
    for (const groupId of this.memberships.get(userId) ?? []) {
      const group = this.find(groupId)
      if (!group || group.archived) continue
      for (const permission of group.permissions) granted.add(permission)
    }

    return Promise.resolve(PermissionMemoryRepository.known([...granted]))
  }

  async syncCatalog(slugs: ReadonlyArray<Permission>): Promise<void> {
    const kept = new Set<string>(slugs)
    const inUse = new Set<string>()
    for (const group of this.groups)
      for (const permission of group.permissions)
        if (!kept.has(permission)) inUse.add(permission)
    if (inUse.size > 0) {
      throw new Error(
        `permissions dropped from the code are still granted by a group: ${[...inUse].toSorted().join(', ')}; write a migration that moves or removes the grants first`,
      )
    }

    this.slugs.clear()
    for (const slug of kept) this.slugs.add(slug)
  }

  groupBySlug(slug: string): Promise<SeededGroupRead | null> {
    const group = this.live(slug)
    if (!group) return Promise.resolve(null)

    return Promise.resolve({
      id: group.id,
      system: group.system,
      grantedByDefault: PermissionMemoryRepository.known([
        ...group.grantedByDefault,
      ]),
    })
  }

  async createSystemGroup(input: SystemGroupInput): Promise<void> {
    this.assertInCatalog(input.permissions)

    this.store({
      slug: input.slug,
      name: input.name,
      system: true,
      permissions: input.permissions,
      grantedByDefault: input.permissions,
      archived: false,
    })
  }

  async grantDefaults(
    groupId: string,
    permissions: ReadonlyArray<Permission>,
  ): Promise<void> {
    this.assertInCatalog(permissions)

    const group = this.find(groupId)
    if (!group) return

    for (const permission of permissions) {
      group.permissions.add(permission)
      group.grantedByDefault.add(permission)
    }
  }

  async joinSignUpGroup(userId: string): Promise<void> {
    const slug = PermissionGroup.signUpSlug(
      this.signUp.groups,
      this.signUp.slug,
    )
    if (slug === null) return

    const group = this.live(slug)
    if (!group || !group.system)
      throw new Error(PermissionRepository.signUpGroupMissing(slug))

    this.join(userId, group.id)
  }

  grantOwner(email: string): Promise<boolean> {
    const account = this.accounts.get(email.toLowerCase())
    if (!account || account.deleted) return Promise.resolve(false)

    account.owner = true
    return Promise.resolve(true)
  }

  private store(input: {
    readonly slug: string
    readonly name: string
    readonly system: boolean
    readonly permissions: ReadonlyArray<string>
    readonly grantedByDefault: ReadonlyArray<string>
    readonly archived: boolean
  }): string {
    this.sequence += 1
    const id = `group-${this.sequence}`
    this.groups.push({
      id,
      slug: input.slug,
      name: input.name,
      system: input.system,
      permissions: new Set(input.permissions),
      grantedByDefault: new Set(input.grantedByDefault),
      archived: input.archived,
    })
    return id
  }

  /** The live group with this slug: an archived one does not hold it. */
  private live(slug: string): StoredGroup | undefined {
    return this.groups.find((item) => item.slug === slug && !item.archived)
  }

  private find(groupId: string): StoredGroup | undefined {
    return this.groups.find((group) => group.id === groupId)
  }

  /** The foreign key of the grants: a slug outside the catalog table is refused, as in Postgres. */
  private assertInCatalog(permissions: ReadonlyArray<Permission>): void {
    const missing = permissions.filter(
      (permission) => !this.slugs.has(permission),
    )
    if (missing.length === 0) return

    throw new Error(
      `permissions outside the catalog table: ${missing.join(', ')}`,
    )
  }

  private static known(values: ReadonlyArray<string>): Permission[] {
    return values
      .filter((value) => PermissionCatalog.isPermission(value))
      .toSorted()
  }
}
