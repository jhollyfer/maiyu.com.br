import { STAFF_USER_ROLES, type Actor } from '@maiyu/shared'

import { TenantScope } from '#core/tenant-scope'
import PermissionPolicy from '#policies/permission-policy.base'

/**
 * The tenant checks over `PermissionPolicy` (DECISIONS.md #390), until the kit's tenant leaves in
 * batch 7 (DECISIONS.md #1050): the denials (`hidden`, `forbidden`) and `allows` come from the base.
 * They read the `actor`'s active membership through `TenantScope`, the same rule the repository base
 * filters by: a record of another tenant is `hidden`, and a parent tenant reads its children's
 * records and never writes them. The end customer (no membership) owns the rows of customer tables
 * whose `customer_id` is its own (`ownsRow`, DECISIONS.md #397). A new policy extends
 * `PermissionPolicy`, not this one.
 */
export default abstract class SessionScopedPolicy extends PermissionPolicy {
  /** Whether the record's tenant is one the `actor` reads: its own or a child. */
  protected readsTenant(actor: Actor, tenantId: string | null): boolean {
    return TenantScope.ofAccess(actor).canRead(tenantId)
  }

  /** Whether the record's tenant is the one the `actor` writes in. */
  protected writesTenant(actor: Actor, tenantId: string | null): boolean {
    return TenantScope.ofAccess(actor).canWrite(tenantId)
  }

  /**
   * Whether the row of a customer table is the `actor`'s own (`customer_id`, DECISIONS.md #397):
   * the end customer reaches its rows in any tenant, and only them.
   */
  protected ownsRow(actor: Actor, customerId: string | null): boolean {
    return TenantScope.ofAccess(actor).owns(customerId)
  }

  /**
   * Who reaches a row of a customer table: its owner, the staff of its own tenant for a row a
   * customer owns (never a plain member, never the parent), the tenant's staff for the tenant's own
   * row. The same rule as `CustomerScoped`.
   */
  protected reachesCustomerRow(
    actor: Actor,
    tenantId: string | null,
    customerId: string | null,
  ): boolean {
    if (this.ownsRow(actor, customerId)) return true
    if (customerId !== null)
      return TenantScope.ofAccess(actor).servesCustomersOf(tenantId)

    return this.isStaffOf(actor, tenantId)
  }

  /** Staff of the active tenant reading a record of a tenant it reads. */
  protected isStaffOf(actor: Actor, tenantId: string | null): boolean {
    const role = actor.tenant?.role
    if (!role || !STAFF_USER_ROLES.includes(role)) return false

    return this.readsTenant(actor, tenantId)
  }
}
