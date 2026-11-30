import { AsyncLocalStorage } from 'node:async_hooks'

import { HttpContext } from '@adonisjs/core/http'

import {
  PLATFORM_ROLE,
  PLATFORM_STAFF_ROLES,
  STAFF_USER_ROLES,
} from '@maiyu/shared'
import type { Actor } from '@maiyu/shared'

/**
 * What a reader of a customer table adds to the base rule. `platformOwn`: the platform's own rows
 * (`tenant_id` and `customer_id` null) are also read by the platform's staff (`platformStaff`), and
 * not only by its owner: the file library declares it, because the platform's files (the global
 * catalog's images) are read by the whole platform team (DECISIONS.md #803). Off by default.
 */
export type ReadOwnedOptions = { readonly platformOwn?: boolean }

/** Who the request is among the tenants' rows; each kind is one factory below. */
type Kind = 'none' | 'member' | 'platform' | 'customer' | 'public'

/**
 * What the async context carries besides the `HttpContext`.
 *
 * - `request`: every request, opened by the first server middleware (`tenant-request.middleware.ts`)
 *   before anything of the application runs. It is this storage's own mark, so leaving the
 *   framework's context from inside the request (`HttpContext.runOutsideContext`, an
 *   `AsyncLocalStorage.snapshot` taken there) does not erase it. A snapshot or `AsyncResource` made
 *   before the request (at module top, on boot) carries the boot's context, unmarked: only
 *   `pattern:check` `async-context-outside-core` refuses it (`backend.md` §4.14).
 * - `declared`: a process said where it works (`TenantScope.system`, `TenantScope.of`), and `scope`
 *   is the one tenant (`null`: every tenant, on purpose).
 * - `detached`: a job dispatch left the request it was started in (`JobDispatch.outsideRequest`), so
 *   the request's scope no longer reaches it, and the job declares its own `of`.
 *
 * `fromRequest` marks work that a request started, through every nested store: there `system`
 * throws, and `of` is accepted only once, inside a job dispatch (DECISIONS.md #1013).
 */
type Declared =
  | { readonly kind: 'request'; readonly fromRequest: true }
  | {
      readonly kind: 'declared'
      readonly scope: TenantScope | null
      readonly fromRequest: boolean
      /** The job dispatch this declaration runs in, `null` outside one. */
      readonly dispatch: DispatchTenant | null
    }
  | {
      readonly kind: 'detached'
      readonly fromRequest: boolean
      readonly dispatch: DispatchTenant
    }

/**
 * The tenant a job dispatch works in (DECISIONS.md #1013): its first `TenantScope.of` fixes it, and
 * every later `of` of the same dispatch, one after the other or nested, must name the same one. One
 * per dispatch, held by its `detached` store and passed to every store nested in it (an `of`, a
 * `JobDispatch.outsideRequest` dispatched from inside it), so a dispatch never walks from one tenant
 * to another.
 */
class DispatchTenant {
  private fixed: { readonly tenantId: string | null } | null = null

  /** Whether `tenantId` is the dispatch's tenant; the first call fixes it. */
  accepts(tenantId: string | null): boolean {
    if (this.fixed === null) {
      this.fixed = { tenantId }
      return true
    }

    return this.fixed.tenantId === tenantId
  }
}

/**
 * Where the declarations live: one `AsyncLocalStorage`, not exported, so only `TenantScope` and
 * `JobDispatch` below enter it. `run`, never `enterWith`: the store ends with the callback.
 */
class TenantContext {
  static readonly storage = new AsyncLocalStorage<Declared>()

  /**
   * Whether the running work was started by a request, even after it left it: the mark of the
   * store. With no store at all, an `HttpContext` (a spec's stubbed request, or a server without
   * the middleware) also counts, which can only refuse more.
   */
  static fromRequest(): boolean {
    const store = TenantContext.storage.getStore()
    if (store) return store.fromRequest

    return HttpContext.get() !== null
  }

  /** The job dispatch the running work is in, `null` outside one. */
  static dispatch(): DispatchTenant | null {
    const store = TenantContext.storage.getStore()
    if (!store || store.kind === 'request') return null

    return store.dispatch
  }
}

/**
 * Tenant data touched where nothing declared a scope: a command, job, listener or seeder that
 * forgot `TenantScope.system`/`TenantScope.of`. A programming error, not a business failure: it
 * breaks the process instead of reading every tenant (DECISIONS.md #1010).
 */
export class TenantScopeMissingError extends Error {
  constructor() {
    super(
      'Tenant scope missing: tenant data was touched outside a request with no declared scope. ' +
        'Wrap the process in TenantScope.system(fn) (every tenant, on purpose) or ' +
        'TenantScope.of(tenantId, fn) (one tenant).',
    )
    this.name = 'TenantScopeMissingError'
  }
}

/**
 * A request that tried to widen its own scope (DECISIONS.md #1012): `TenantScope.system` inside a
 * request, or `TenantScope.of` for another tenant than the session's. A programming error: a route
 * never reaches past the tenant its session works in.
 */
export class TenantScopeDeclarationError extends Error {
  constructor(reason: string) {
    super(`Tenant scope declaration refused inside a request: ${reason}`)
    this.name = 'TenantScopeDeclarationError'
  }
}

/** Where a new row of a customer table goes, and who owns it (`null`: the tenant's own row). */
export type InsertTarget = {
  readonly tenantId: string | null
  readonly customerId: string | null
}

/**
 * What a request may read and write among the tenants' rows (DECISIONS.md #390, #397). It is the
 * one place the tenant rule lives: the repository helpers (`TenantScoped`, `CustomerScoped`), the
 * in-memory repositories and the policy base read it, and no use case writes `where tenant_id` by
 * hand.
 *
 * Two kinds of table, each declared by its repository through the helper it uses:
 *
 * - a tenant table (`TenantScoped`) belongs to the tenant: its members read and write it, a parent
 *   reads its children's, the public reads the URL's tenant, a customer reads nothing;
 * - a customer table (`CustomerScoped`: an order, a payment proof, the file a customer uploads)
 *   also belongs to the account in its `customer_id`. The owner reads and changes its rows in any
 *   tenant; a row a customer owns reaches, besides its owner, only the staff (`STAFF_USER_ROLES`)
 *   of its own tenant: not a plain member, not the parent tenant (its read is aggregate, #390), not
 *   the public. Only here a customer, or a public route that declared its write, creates a row
 *   (`customerTarget`); a tenant table takes its new rows from `tenantTarget`, which refuses both.
 *
 * The fields:
 *
 * - `tenantId` is where a member writes and the tenant of the URL on a public route; for a customer,
 *   only the tenant its new rows go to.
 * - `readable` adds what the request reads besides its own tenant: the children of a parent tenant
 *   (read only, DECISIONS.md #390), or every tenant of the city on a city-wide public route.
 * - `accountId` is the account behind the session, the owner it matches in a customer table.
 *
 * A request carries one (`ctx.tenantScope`, set by `auth.middleware.ts` or
 * `public-tenant.middleware.ts`), and a request without one gets `none()`. Outside a request (a
 * command, a job, a listener, a seeder) the scope is declared, never assumed (DECISIONS.md #1010):
 * `TenantScope.system(fn)` works across every tenant on purpose (the storage cleanup, a purge) and
 * `current()` answers `null` there, so the repository does not filter; `TenantScope.of(tenantId,
 * fn)` works in one tenant (a job that came with its row's tenant). Tenant data touched with
 * neither throws `TenantScopeMissingError`: forgetting the tenant breaks the process instead of
 * handing it every customer's rows. Inside a request nothing widens it (DECISIONS.md #1012): `system`
 * throws and `of` only accepts the session's tenant. The declaration lives in an `AsyncLocalStorage` run (`run`, not
 * `enterWith`: the store ends with the callback,
 * _doc-lib/nodejs.md#api/async_context, https://nodejs.org/docs/latest-v24.x/api/async_context.html),
 * the same mechanism the framework uses for `HttpContext.get()`
 * (_doc-lib/adonisjs.md#guides/basics/http-context, https://docs.adonisjs.com/guides/basics/http-context:
 * outside a request there is no context, and a job or command receives what it needs).
 */
export class TenantScope {
  private constructor(
    private readonly kind: Kind,
    readonly tenantId: string | null,
    readonly readable: ReadonlyArray<string>,
    readonly accountId: string | null,
    /** A public route that declared its write: it creates rows of customer tables only. */
    private readonly inserts: boolean = false,
    /** A member whose role is staff: it reaches the customers' rows of its own tenant. */
    private readonly staff: boolean = false,
    /** The account is the platform's own staff (`PLATFORM_STAFF_ROLES`), whatever else it is. */
    readonly platformStaff: boolean = false,
  ) {}

  /** Whether the request writes a tenant's rows: a member, or the platform owner. */
  get writes(): boolean {
    return this.kind === 'member' || this.kind === 'platform'
  }

  /** Owns the rows of no tenant (`tenant_id` null): the platform owner outside any tenant. */
  get platform(): boolean {
    return this.kind === 'platform'
  }

  /** No tenant, no platform, no account: reads and writes nothing. */
  static none(): TenantScope {
    return new TenantScope('none', null, [], null)
  }

  /**
   * The session's scope: its active membership and the children it reads; without one, the
   * platform's rows for the platform owner. An account that has memberships is never a customer:
   * with several and no pick (`hasMembership`) it reaches nothing until it picks one. Only an account
   * with no membership at all is the end customer.
   */
  static ofAccess(
    actor: Pick<Actor, 'id' | 'tenant' | 'platformRole'>,
    hasMembership = false,
  ): TenantScope {
    const platformStaff = PLATFORM_STAFF_ROLES.includes(actor.platformRole)
    if (actor.tenant)
      return new TenantScope(
        'member',
        actor.tenant.id,
        actor.tenant.childIds,
        actor.id,
        false,
        STAFF_USER_ROLES.includes(actor.tenant.role),
        platformStaff,
      )
    if (actor.platformRole === PLATFORM_ROLE.OWNER)
      return new TenantScope(
        'platform',
        null,
        [],
        actor.id,
        false,
        false,
        platformStaff,
      )
    if (hasMembership)
      return new TenantScope(
        'none',
        null,
        [],
        null,
        false,
        false,
        platformStaff,
      )

    return new TenantScope(
      'customer',
      null,
      [],
      actor.id,
      false,
      false,
      platformStaff,
    )
  }

  /**
   * The end customer (DECISIONS.md #397): an account acting outside any membership, such as the
   * resident ordering from a restaurant. `tenantId` is the tenant the URL names, where its new rows
   * go; `null` when the route names none, and then it only reads and changes what it owns.
   */
  static ofCustomer(accountId: string, tenantId: string | null): TenantScope {
    return new TenantScope('customer', tenantId, [], accountId)
  }

  /**
   * A public route: one tenant, or every tenant of the city when the URL names none. Read only,
   * unless the route declares `inserts` (an anonymous report, DECISIONS.md #397): then it creates
   * rows of customer tables in the URL's tenant, and still changes no existing row. It never reads
   * the platform's rows nor a row a customer owns.
   */
  static ofPublic(
    tenantId: string | null,
    cityTenantIds: ReadonlyArray<string>,
    options: { readonly inserts?: boolean } = {},
  ): TenantScope {
    const inserts = options.inserts ?? false
    if (tenantId) return new TenantScope('public', tenantId, [], null, inserts)

    return new TenantScope('public', null, cityTenantIds, null, inserts)
  }

  /**
   * Runs `callback` as the system, across every tenant on purpose: a purge, a cleanup, a platform
   * command. Inside it `current()` answers `null` and no repository filters. Declared by whoever
   * sweeps every tenant, never by a route (`backend.md` §4.14).
   */
  static system<TResult>(callback: () => TResult): TResult {
    // `fromRequest` and not only the request: a job dispatch left the request but a request
    // started it, and from there only `of` with the row's tenant is accepted (#1013).
    if (TenantContext.fromRequest())
      throw new TenantScopeDeclarationError(
        'TenantScope.system reads every tenant and only a process outside a request declares it',
      )

    return TenantContext.storage.run(
      { kind: 'declared', scope: null, fromRequest: false, dispatch: null },
      callback,
    )
  }

  /**
   * Runs `callback` in one tenant (`null`: the platform's own rows), as its staff: it reads and
   * writes the tenant's rows and those of its customers, and nothing of another tenant. For a job
   * that came with the tenant of the row it works on.
   *
   * Inside a request it widens nothing (DECISIONS.md #1012): only the session's own tenant is
   * accepted, and the request keeps its scope (a customer stays a customer, a member is not made
   * staff); another tenant throws `TenantScopeDeclarationError`.
   */
  static of<TResult>(
    tenantId: string | null,
    callback: () => TResult,
  ): TResult {
    const request = TenantScope.request()
    if (request) {
      if (request.tenantId !== tenantId)
        throw new TenantScopeDeclarationError(
          'TenantScope.of names another tenant than the session works in',
        )

      return callback()
    }

    // Work a request started, out of the framework's context: only the job dispatch declares, in
    // one tenant (DECISIONS.md #1013). Its first `of` fixes the tenant; a later `of` of the same
    // dispatch, nested or one after the other, runs only with that tenant, and another one throws.
    const store = TenantContext.storage.getStore()
    if (store?.fromRequest === true) {
      if (store.kind === 'declared' && store.scope?.tenantId === tenantId)
        return callback()
      if (store.kind !== 'detached' || !store.dispatch.accepts(tenantId))
        throw new TenantScopeDeclarationError(
          'TenantScope.of from work a request started is declared only by its job dispatch, in one tenant',
        )
    }

    return TenantContext.storage.run(
      {
        kind: 'declared',
        scope: TenantScope.ofTenant(tenantId),
        fromRequest: TenantContext.fromRequest(),
        dispatch: store?.dispatch ?? null,
      },
      callback,
    )
  }

  /**
   * Runs `callback` as a request (DECISIONS.md #1013): the first server middleware wraps every
   * request in it. It only restricts: inside it `system` throws and `of` never leaves the session's
   * tenant, also after `HttpContext.runOutsideContext`.
   */
  static markRequest<TResult>(callback: () => TResult): TResult {
    return TenantContext.storage.run(
      { kind: 'request', fromRequest: true },
      callback,
    )
  }

  /** The scope `of` declares: a tenant's staff, or the platform owner for the platform's rows. */
  private static ofTenant(tenantId: string | null): TenantScope {
    if (tenantId === null) return new TenantScope('platform', null, [], null)

    return new TenantScope('member', tenantId, [], null, false, true)
  }

  /**
   * The scope in force: what a process declared (`system` answers `null`: no filter), else the
   * running request's. Neither throws `TenantScopeMissingError` (DECISIONS.md #1010).
   */
  static current(): TenantScope | null {
    const declared = TenantContext.storage.getStore()
    if (declared?.kind === 'declared') return declared.scope

    const request = TenantScope.request()
    if (!request) throw new TenantScopeMissingError()

    return request
  }

  /**
   * The running request's scope, `null` outside a request. A `declared` or `detached` store means
   * outside: a declaration is only ever made outside a request (inside one `system` throws and `of`
   * stores nothing), and a job dispatch left it, so those stores also hide a stubbed or inherited
   * `HttpContext`. The `request` mark reads the framework's context.
   */
  private static request(): TenantScope | null {
    const store = TenantContext.storage.getStore()
    if (store && store.kind !== 'request') return null

    const context = HttpContext.get()
    if (!context) return null

    return context.tenantScope ?? TenantScope.none()
  }

  /** Whether the scope in force reads a row of `tenantId`; the declared system reads every row. */
  static reads(tenantId: string | null): boolean {
    return TenantScope.current()?.canRead(tenantId) ?? true
  }

  /**
   * `reads`, and also the platform's own rows (`tenant_id` null) for the platform's staff, owner or
   * administrator (DECISIONS.md #850): a table the staff reads above the tenants, like the audit
   * trail. Another tenant's rows stay hidden from it.
   */
  static readsPlatformOwn(tenantId: string | null): boolean {
    const scope = TenantScope.current()
    if (!scope) return true
    if (tenantId === null && scope.platformStaff) return true

    return scope.canRead(tenantId)
  }

  /** Whether the scope in force writes a row of `tenantId`; the declared system writes every row. */
  static writes(tenantId: string | null): boolean {
    return TenantScope.current()?.canWrite(tenantId) ?? true
  }

  /** `canReadOwned` for the scope in force; the declared system reads everything. */
  static readsOwned(
    tenantId: string | null,
    customerId: string | null,
    options: ReadOwnedOptions = {},
  ): boolean {
    return (
      TenantScope.current()?.canReadOwned(tenantId, customerId, options) ?? true
    )
  }

  /** `canWriteOwned` for the scope in force; the declared system writes everything. */
  static writesOwned(
    tenantId: string | null,
    customerId: string | null,
  ): boolean {
    return TenantScope.current()?.canWriteOwned(tenantId, customerId) ?? true
  }

  /** `customerTarget` for the scope in force; the declared system creates a row of no tenant. */
  static customerTargetOf(): InsertTarget | null {
    const scope = TenantScope.current()
    if (!scope) return { tenantId: null, customerId: null }

    return scope.customerTarget()
  }

  /** `tenantTarget` for the scope in force; the declared system creates a row of no tenant. */
  static tenantTargetOf(): { readonly tenantId: string | null } | null {
    const scope = TenantScope.current()
    if (!scope) return { tenantId: null }

    return scope.tenantTarget()
  }

  /**
   * The membership a session works in: the `preferred` one (the account's last pick) when it is
   * still there, else the only one, else none, so an account with several picks explicitly.
   */
  static pick<TRow extends { readonly id: string }>(
    rows: ReadonlyArray<TRow>,
    preferred: string | null,
  ): TRow | undefined {
    const kept = rows.find((row) => row.id === preferred)
    if (kept) return kept
    if (rows.length !== 1) return undefined

    return rows.at(0)
  }

  /** Every tenant whose rows the scope reads: its own, then the readable ones; none for a customer. */
  tenantIds(): string[] {
    if (this.kind === 'customer' || this.kind === 'none') return []
    if (this.tenantId === null) return [...this.readable]

    return [this.tenantId, ...this.readable]
  }

  /** A row of a tenant table. */
  canRead(tenantId: string | null): boolean {
    if (tenantId === null) return this.platform

    return this.tenantIds().includes(tenantId)
  }

  /** A row of a tenant table. */
  canWrite(tenantId: string | null): boolean {
    if (!this.writes) return false
    if (tenantId === null) return this.platform

    return tenantId === this.tenantId
  }

  /** Whether `customerId` is the account behind the request. */
  owns(customerId: string | null): boolean {
    return customerId !== null && customerId === this.accountId
  }

  /** Whether the request is the end customer (no membership at all). */
  get customer(): boolean {
    return this.kind === 'customer'
  }

  /** The staff of the row's own tenant: who reaches a row a customer owns, besides its owner. */
  servesCustomersOf(tenantId: string | null): boolean {
    return tenantId !== null && tenantId === this.servedTenantId()
  }

  /** The tenant whose customers' rows the request reaches: its own, and only for staff. */
  servedTenantId(): string | null {
    if (!this.staff) return null

    return this.tenantId
  }

  /**
   * A row of a customer table: its owner; the tenant's own rows (`customer_id` null) like a tenant
   * table; a customer's row only for the staff of its own tenant.
   */
  canReadOwned(
    tenantId: string | null,
    customerId: string | null,
    options: ReadOwnedOptions = {},
  ): boolean {
    if (this.owns(customerId)) return true
    if (customerId !== null) return this.servesCustomersOf(tenantId)
    if (options.platformOwn === true && tenantId === null && this.platformStaff)
      return true

    return this.canRead(tenantId)
  }

  /** A row of a customer table: its owner, and the same members `canReadOwned` lets in, writing. */
  canWriteOwned(tenantId: string | null, customerId: string | null): boolean {
    if (this.owns(customerId)) return true
    if (customerId !== null) return this.servesCustomersOf(tenantId)

    return this.canWrite(tenantId)
  }

  /**
   * Where a new row of a tenant table goes: the member's tenant or, for its owner, the platform.
   * `null` for a customer and for every public route, even one that declared its write: they create
   * rows of customer tables only (`customerTarget`).
   */
  tenantTarget(): { readonly tenantId: string | null } | null {
    if (!this.writes) return null

    return { tenantId: this.tenantId }
  }

  /**
   * Where a new row of a customer table goes: the member's tenant (owned by the tenant), the
   * platform for its owner, the URL's tenant for a customer (owned by it) or for a declared public
   * write (owned by nobody). `null` when the request may not create one.
   */
  customerTarget(): InsertTarget | null {
    if (this.writes) return { tenantId: this.tenantId, customerId: null }
    if (this.tenantId === null) return null
    if (this.kind === 'customer')
      return { tenantId: this.tenantId, customerId: this.accountId }
    if (this.kind === 'public' && this.inserts)
      return { tenantId: this.tenantId, customerId: null }

    return null
  }
}

/**
 * The one way out of the request (DECISIONS.md #1013): a job dispatch. With the `sync` adapter the
 * job runs inside the dispatching call, and so inside the request
 * (_doc-lib/adonisjs.md#guides/digging-deeper/queues, https://docs.adonisjs.com/guides/digging-deeper/queues);
 * it must run as the worker runs it, outside, where neither the `HttpContext` nor the request's
 * scope reach it and the job declares `TenantScope.of` with the tenant of its row.
 * `HttpContext.runOutsideContext` is the framework's own exit of its async local storage (installed
 * type, `@adonisjs/http-server` 9.4 `HttpContext.runOutsideContext`, "code that should not have
 * access to the current HTTP context"; página oficial não conferida para o método); the `detached`
 * mark keeps the exit for a stubbed `HttpContext.get()`.
 *
 * What the exit does not open: work a request started stays marked `fromRequest`, so
 * `TenantScope.system` inside it throws. Only `app/jobs/` calls it (`pattern:check`
 * `tenant-scope-declaration`).
 */
export class JobDispatch {
  /** Runs `dispatch` on the next tick, out of the request; the caller handles its rejection. */
  static outsideRequest(dispatch: () => Promise<unknown>): Promise<unknown> {
    const fromRequest = TenantContext.fromRequest()
    // A dispatch from inside another one is the same dispatch: it keeps the tenant the outer one
    // fixed, so nesting `outsideRequest` never opens another tenant.
    const tenant = TenantContext.dispatch() ?? new DispatchTenant()
    // `Promise.resolve().then`: a dispatcher that throws before returning its promise rejects the
    // same promise, and never reaches the caller synchronously.
    const outside = () =>
      TenantContext.storage.run(
        { kind: 'detached', fromRequest, dispatch: tenant },
        () => Promise.resolve().then(dispatch),
      )
    if (!HttpContext.usingAsyncLocalStorage) return outside()

    return HttpContext.runOutsideContext(outside)
  }
}
