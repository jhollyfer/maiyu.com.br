import SecurityEvent from '#core/security-event'

/** Why the permissions of accounts changed, as the `permissions_changed` line says it. */
export type PermissionChangeReason =
  (typeof PermissionSecurity.REASONS)[keyof typeof PermissionSecurity.REASONS]

/**
 * The security line of a change of permissions (`_standards/backend.md` §5.5, DECISIONS.md #1165):
 * `permissions_changed`, written by the use case that changed what a group grants or which groups
 * an account is in, after its write, never deduced from the route. No session is revoked: the
 * capability is read from the database on every request (`auth()`), so the change holds at the next
 * one, and the line is what is left to tell that it happened.
 *
 * The line carries the id of the group or of the account and the reason; never a name or a contact.
 * Who did it is the `actorId` every security line already has. `record` never throws: the change
 * is already saved, and a logger that fails must not turn the answer into a `500`.
 */
export class PermissionSecurity {
  static readonly REASONS = {
    GROUP_EDITED: 'group_edited',
    GROUP_ARCHIVED: 'group_archived',
    GROUP_RESTORED: 'group_restored',
    GROUPS_ASSIGNED: 'groups_assigned',
  } as const

  /** What a group grants changed, for every account in it. */
  static group(groupId: string, reason: PermissionChangeReason): void {
    PermissionSecurity.record({ groupId, reason })
  }

  /** The groups of one account changed. */
  static account(userId: string): void {
    PermissionSecurity.record({
      userId,
      reason: PermissionSecurity.REASONS.GROUPS_ASSIGNED,
    })
  }

  private static record(detail: Readonly<Record<string, string>>): void {
    try {
      SecurityEvent.recordCurrent(
        SecurityEvent.EVENTS.PERMISSIONS_CHANGED,
        detail,
      )
    } catch {
      // The change is saved: there is no other place to say that the line was not written.
    }
  }
}
