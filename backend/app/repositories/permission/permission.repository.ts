import type { Permission } from '@maiyu/shared'

/** A group as the seed reads it: whether it is the seed's, and what the seed already granted once. */
export type SeededGroupRead = {
  readonly id: string
  readonly system: boolean
  readonly grantedByDefault: ReadonlyArray<Permission>
}

/** A system group the seed creates: its permissions are also what it granted by default. */
export type SystemGroupInput = {
  readonly slug: string
  readonly name: string
  readonly permissions: ReadonlyArray<Permission>
}

/**
 * The permissions and groups the kit reads (`_standards/backend.md` §4.14, DECISIONS.md #1050), by
 * intent (`_standards/domain.md` §5.1). The account's capability is read here on every request,
 * never from the token; the rest is what the seed and the `owner:grant` command write.
 */
export abstract class PermissionRepository {
  /**
   * The union of the permissions of the account's live groups, sorted, each once. A slug the code no
   * longer has is left out. The platform owner's full catalog is `auth()`'s, not this read's.
   */
  abstract slugsOf(userId: string): Promise<Permission[]>

  /**
   * Makes the catalog table equal to `slugs`: inserts the missing ones and deletes the ones the code
   * dropped. Throws, changing nothing, when a dropped slug is still granted by a group: renaming a
   * permission is a migration that moves the grants first, never a silent loss.
   */
  abstract syncCatalog(slugs: ReadonlyArray<Permission>): Promise<void>

  /**
   * The live group with this slug; `null` when no live group has it. An archived group frees its slug
   * (`permission_groups_slug_alive_key`, unique among the live ones only), so it is never the answer:
   * the seed creates the live group next to it and writes nothing to the archived one.
   */
  abstract groupBySlug(slug: string): Promise<SeededGroupRead | null>

  /** Creates a system group granting `permissions`, which are also its `grantedByDefault`. */
  abstract createSystemGroup(input: SystemGroupInput): Promise<void>

  /**
   * Grants `permissions` to the group and adds them to its `grantedByDefault`, together: a default
   * the seed granted once is never granted again, even if the administrator revokes it.
   */
  abstract grantDefaults(
    groupId: string,
    permissions: ReadonlyArray<Permission>,
  ): Promise<void>

  /**
   * Puts the account that signed up through the project's public route in the project's sign-up
   * group, in the transaction in progress (DECISIONS.md #1070). It takes no slug: the group is the
   * one of `SignUpGroupConfig` (`database/data/permission-groups.ts`), so no caller can put an
   * account in another group, `administrator` included. No sign-up group writes nothing, and joining
   * twice is the same as once. Throws, joining nothing, when the configured group is outside the
   * project's list or holds the whole catalog (`PermissionGroup.signUpSlug`, the seed's rule, here
   * too because the seed runs after the container serves), or when no live group of the seed
   * (`system`) has the slug: a group the client created with that slug, with whatever permissions
   * it holds, never receives the new accounts, and an account that should be born in a group is not
   * created without it.
   */
  abstract joinSignUpGroup(userId: string): Promise<void>

  /**
   * Makes the live account with this e-mail (any case) the platform owner (`node ace owner:grant`).
   * `false` when no live account has it.
   */
  abstract grantOwner(email: string): Promise<boolean>

  /**
   * The text of the defect both implementations throw when no live group of the seed has the
   * sign-up slug: none at all, an archived one, or a live group of the client that took the slug
   * (the seed skips that one with a warning). A wrong deploy, not a refusal to the person signing
   * up, so it is a plain `Error`, never a fact the use case translates (`_standards/backend.md` §4.2).
   */
  protected static signUpGroupMissing(slug: string): string {
    return `no live system permission group has the slug ${slug}, the project's SIGN_UP_GROUP: run the seed (node ace db:seed) before the sign-up route serves, and rename a group of the client that took the slug`
  }
}
