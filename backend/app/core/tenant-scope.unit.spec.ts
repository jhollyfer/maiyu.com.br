import { createServer } from 'node:http'

import { ServerFactory } from '@adonisjs/core/factories/http'
import { HttpContext } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'
import { test } from '@japa/runner'

import { PLATFORM_ROLE } from '@maiyu/shared'
import type { PlatformRole, UserRole } from '@maiyu/shared'

import {
  JobDispatch,
  TenantScope,
  TenantScopeDeclarationError,
  TenantScopeMissingError,
} from '#core/tenant-scope'
import { scopedHttpContext } from '#tests/http-context-fixtures'
import { NO_NON_STAFF_ROLE, ROLE_FIXTURES } from '#tests/role-fixtures'

test.group('TenantScope', () => {
  test('a public scope reads the URL tenant and writes nothing', ({
    assert,
  }) => {
    const one = TenantScope.ofPublic('t1', [])
    assert.isTrue(one.canRead('t1'))
    assert.isFalse(one.canWrite('t1'))

    const city = TenantScope.ofPublic(null, ['t1', 't2'])
    assert.isTrue(city.canRead('t2'))
    assert.isFalse(city.canWrite(null))
    // A city-wide public route never reaches the platform's rows (tenant_id null).
    assert.isFalse(city.canRead(null))
  })

  test('a session scope writes its own tenant and only reads the children', ({
    assert,
  }) => {
    const scope = TenantScope.ofAccess({
      id: 'a1',
      platformRole: 'USER',
      tenant: {
        id: 'parent',
        cityId: 'c1',
        role: ROLE_FIXTURES.staff,
        childIds: ['child'],
      },
    })
    assert.isTrue(scope.canWrite('parent'))
    assert.isTrue(scope.canRead('child'))
    assert.isFalse(scope.canWrite('child'))
  })

  test('without a membership the scope owns nothing; the platform owner owns the platform rows', ({
    assert,
  }) => {
    const none = TenantScope.ofAccess({
      id: 'a1',
      platformRole: 'USER',
      tenant: null,
    })
    assert.isFalse(none.canRead(null))
    assert.isFalse(none.canWrite(null))

    const owner = TenantScope.ofAccess({
      id: 'o1',
      platformRole: 'OWNER',
      tenant: null,
    })
    assert.isTrue(owner.canRead(null))
    assert.isTrue(owner.canWrite(null))
    assert.isFalse(owner.canRead('t1'))
  })

  // DECISIONS.md #404: `PLATFORM_STAFF_ROLES` is OWNER and ADMINISTRATOR. Without this, the platform
  // ADMINISTRATOR could lose the flag (the list is the only place that says who it is) and nothing
  // in a project without the Pix, the only feature that reads it, would notice.
  test('the platform staff flag is set for the owner and the platform administrator, and for no one else', ({
    assert,
  }) => {
    const flag = (platformRole: PlatformRole) =>
      TenantScope.ofAccess({ id: 'a1', platformRole, tenant: null })
        .platformStaff

    assert.isTrue(flag(PLATFORM_ROLE.OWNER))
    assert.isTrue(flag(PLATFORM_ROLE.ADMINISTRATOR))
    assert.isFalse(flag(PLATFORM_ROLE.USER))
  })

  test('the platform administrator is staff in every scope the account can end up in, and reaches no tenant row', ({
    assert,
  }) => {
    const administrator = {
      id: 'a1',
      platformRole: PLATFORM_ROLE.ADMINISTRATOR,
    }
    const member = TenantScope.ofAccess({
      ...administrator,
      tenant: {
        id: 't1',
        cityId: 'c1',
        role: ROLE_FIXTURES.staff,
        childIds: [],
      },
    })
    const picking = TenantScope.ofAccess(
      { ...administrator, tenant: null },
      true,
    )
    const customer = TenantScope.ofAccess({ ...administrator, tenant: null })

    assert.isTrue(member.platformStaff)
    assert.isTrue(picking.platformStaff)
    assert.isTrue(customer.platformStaff)
    // Staff of the platform is not the owner: the platform's own rows stay the owner's.
    assert.isFalse(customer.canRead(null))
    assert.isFalse(customer.canWrite(null))
  })

  // DECISIONS.md #397: the account with no membership is a customer. It reads none of a tenant's
  // rows; in a customer table it reads and writes only the rows it owns, in any tenant, and a new
  // one goes to the tenant the URL names.
  test('a customer owns its rows in a customer table and nothing of the tenant', ({
    assert,
  }) => {
    const customer = TenantScope.ofCustomer('a1', 't1')
    assert.isFalse(customer.canRead('t1'))
    assert.isFalse(customer.canWrite('t1'))
    assert.deepEqual(customer.tenantIds(), [])

    assert.isTrue(customer.canReadOwned('t2', 'a1'))
    assert.isTrue(customer.canWriteOwned('t2', 'a1'))
    assert.isFalse(customer.canReadOwned('t1', 'a2'))
    assert.isFalse(customer.canReadOwned('t1', null))
    assert.deepEqual(customer.customerTarget(), {
      tenantId: 't1',
      customerId: 'a1',
    })

    // Without a tenant in the URL the customer only reads its own rows.
    assert.isNull(TenantScope.ofCustomer('a1', null).customerTarget())
  })

  // The verifier's findings 1 and 2: a plain member, and the staff of a parent tenant, are not the
  // staff that serves a customer's row.
  test("only the staff of the row's own tenant reaches a customer's row", ({
    assert,
  }) => {
    const { nonStaff } = ROLE_FIXTURES
    if (nonStaff === null)
      return assert.fail('the project has a non-staff role')
    const access = (role: UserRole) =>
      TenantScope.ofAccess({
        id: 'm1',
        platformRole: 'USER',
        tenant: { id: 't1', cityId: 'c1', role, childIds: ['child'] },
      })
    const staff = access(ROLE_FIXTURES.staff)
    const member = access(nonStaff)

    assert.isTrue(staff.canReadOwned('t1', 'a1'))
    assert.isTrue(staff.canWriteOwned('t1', 'a1'))
    assert.isFalse(staff.canReadOwned('child', 'a1'))
    assert.isTrue(staff.canReadOwned('child', null))
    assert.isFalse(member.canReadOwned('t1', 'a1'))
    assert.isFalse(member.canWriteOwned('t1', 'a1'))
    assert.isTrue(member.canReadOwned('t1', null))
    assert.isTrue(member.canReadOwned('t2', 'm1'))
    assert.deepEqual(member.customerTarget(), {
      tenantId: 't1',
      customerId: null,
    })
  }).skip(ROLE_FIXTURES.nonStaff === null, NO_NON_STAFF_ROLE)

  test("the public never reaches a customer's row", ({ assert }) => {
    const visitor = TenantScope.ofPublic('t1', [])
    assert.isTrue(visitor.canReadOwned('t1', null))
    assert.isFalse(visitor.canReadOwned('t1', 'a1'))
    assert.isNull(visitor.customerTarget())
  })

  // Finding 5: an account with memberships and no pick is not a customer; it reaches nothing.
  test('an account with memberships and no pick reaches nothing until it picks', ({
    assert,
  }) => {
    const undecided = TenantScope.ofAccess(
      { id: 'a1', platformRole: 'USER', tenant: null },
      true,
    )

    assert.isFalse(undecided.customer)
    assert.isFalse(undecided.canReadOwned('t1', 'a1'))
    assert.isNull(undecided.customerTarget())
  })

  // Finding 3: a customer and a declared public write create no row of a tenant table.
  test('only a member or the platform owner gets a tenant-table target', ({
    assert,
  }) => {
    assert.isNull(TenantScope.ofCustomer('a1', 't1').tenantTarget())
    assert.isNull(
      TenantScope.ofPublic('t1', [], { inserts: true }).tenantTarget(),
    )
    assert.deepEqual(
      TenantScope.ofAccess({
        id: 'm1',
        platformRole: 'USER',
        tenant: {
          id: 't1',
          cityId: 'c1',
          role: ROLE_FIXTURES.staff,
          childIds: [],
        },
      }).tenantTarget(),
      { tenantId: 't1' },
    )
  })

  test('a declared public write inserts into the URL tenant and changes no row', ({
    assert,
  }) => {
    const writer = TenantScope.ofPublic('t1', [], { inserts: true })
    assert.deepEqual(writer.customerTarget(), {
      tenantId: 't1',
      customerId: null,
    })
    assert.isFalse(writer.canWrite('t1'))
    assert.isFalse(writer.canWriteOwned('t1', null))

    // A city-wide public route names no tenant, so it has nowhere to write.
    assert.isNull(
      TenantScope.ofPublic(null, ['t1'], { inserts: true }).customerTarget(),
    )
  })
})

test.group('TenantScope outside a request (#1010)', (group) => {
  const within = scopedHttpContext(group)

  test('with no request and no declaration, tenant data throws instead of reading every tenant', ({
    assert,
  }) => {
    assert.throws(() => TenantScope.current(), TenantScopeMissingError)
    assert.throws(() => TenantScope.reads('t1'), TenantScopeMissingError)
    assert.throws(
      () => TenantScope.writesOwned('t1', 'c1'),
      TenantScopeMissingError,
    )
    assert.throws(() => TenantScope.tenantTargetOf(), TenantScopeMissingError)
  })

  test('system declares every tenant on purpose, and only inside its callback', async ({
    assert,
  }) => {
    const seen = await TenantScope.system(async () => {
      // An async continuation keeps the declaration: `run`, not `enterWith`.
      await new Promise((resolve) => setImmediate(resolve))

      return {
        scope: TenantScope.current(),
        reads: [TenantScope.reads('t1'), TenantScope.reads(null)],
        writes: TenantScope.writesOwned('t2', 'c9'),
      }
    })

    assert.isNull(seen.scope)
    assert.deepEqual(seen.reads, [true, true])
    assert.isTrue(seen.writes)
    assert.throws(() => TenantScope.current(), TenantScopeMissingError)
  })

  test('of reaches one tenant, its own rows and its customers rows, and no other', ({
    assert,
  }) => {
    TenantScope.of('t1', () => {
      assert.isTrue(TenantScope.reads('t1'))
      assert.isTrue(TenantScope.writes('t1'))
      assert.isTrue(TenantScope.readsOwned('t1', 'c1'))
      assert.isTrue(TenantScope.writesOwned('t1', 'c1'))
      assert.isFalse(TenantScope.reads('t2'))
      assert.isFalse(TenantScope.readsOwned('t2', 'c1'))
      assert.isFalse(TenantScope.writes(null))
      assert.deepEqual(TenantScope.tenantTargetOf(), { tenantId: 't1' })
    })

    // `null` is the platform's own rows, and still no tenant's.
    TenantScope.of(null, () => {
      assert.isTrue(TenantScope.writes(null))
      assert.isFalse(TenantScope.reads('t1'))
    })
  })

  test('the innermost declaration wins, and the outer one comes back after it', ({
    assert,
  }) => {
    TenantScope.of('t1', () => {
      TenantScope.of('t2', () => {
        assert.isTrue(TenantScope.reads('t2'))
        assert.isFalse(TenantScope.reads('t1'))
      })
      TenantScope.system(() => {
        assert.isNull(TenantScope.current())
      })

      assert.equal(TenantScope.current()?.tenantId, 't1')
    })
  })

  test('inside a request, system throws: a route never reads every tenant (#1012)', async ({
    assert,
  }) => {
    await within(TenantScope.ofPublic('t1', []))

    assert.throws(
      () => TenantScope.system(() => 'every tenant'),
      TenantScopeDeclarationError,
    )
  })

  test('inside a request, of another tenant throws; of the same keeps the request scope, never staff', async ({
    assert,
  }) => {
    const member = TenantScope.ofAccess({
      id: 'a1',
      platformRole: 'USER',
      tenant: {
        id: 't1',
        cityId: 'c1',
        role: ROLE_FIXTURES.nonStaff ?? ROLE_FIXTURES.staff,
        childIds: [],
      },
    })
    await within(TenantScope.ofCustomer('a1', 't1'))

    assert.throws(
      () => TenantScope.of('t2', () => 'other'),
      TenantScopeDeclarationError,
    )
    TenantScope.of('t1', () => {
      // Still the customer: another customer's row of t1 stays out of reach.
      assert.isTrue(TenantScope.current()?.customer)
      assert.isFalse(TenantScope.readsOwned('t1', 'someone-else'))
    })

    // The member keeps its own scope: `of` makes no one the tenant's staff.
    await within(member)
    TenantScope.of('t1', () => {
      assert.strictEqual(TenantScope.current(), member)
      assert.equal(
        TenantScope.current()?.servedTenantId(),
        member.servedTenantId(),
      )
    })
  })

  test('a job dispatch leaves the request: its scope no longer reaches the job, which declares its own', async ({
    assert,
  }) => {
    await within(TenantScope.ofCustomer('a1', 't1'))

    await JobDispatch.outsideRequest(async () => {
      assert.throws(() => TenantScope.current(), TenantScopeMissingError)
      TenantScope.of('t2', () => {
        assert.isTrue(TenantScope.reads('t2'))
        assert.isFalse(TenantScope.reads('t1'))
      })
    })
    assert.isTrue(TenantScope.current()?.customer)
  })

  test('a controller never reaches system, by any path (#1013)', async ({
    assert,
  }) => {
    // What a controller runs: a request scope, then every way to get to `system`.
    await within(TenantScope.ofCustomer('a1', 't1'))
    const every = () => 'every tenant'
    const paths: ReadonlyArray<() => unknown> = [
      () => TenantScope.system(every),
      () => TenantScope['system'](every),
      () => TenantScope.system.call(TenantScope, every),
      () => TenantScope.system.bind(TenantScope)(every),
    ]

    for (const path of paths) assert.throws(path, TenantScopeDeclarationError)

    // Out of the request through the job dispatch: still started by the request, so still refused,
    // directly and from inside an `of`.
    await assert.rejects(
      () => JobDispatch.outsideRequest(async () => TenantScope.system(every)),
      TenantScopeDeclarationError,
    )
    await assert.rejects(
      () =>
        JobDispatch.outsideRequest(async () =>
          TenantScope.of('t2', () => TenantScope.system(every)),
        ),
      TenantScopeDeclarationError,
    )
  })

  test('inside a job dispatch the first of stays: another tenant throws, the same runs (#1013)', async ({
    assert,
  }) => {
    await within(TenantScope.ofCustomer('a1', 't1'))

    await JobDispatch.outsideRequest(async () => {
      TenantScope.of('t2', () => {
        assert.throws(
          () => TenantScope.of('t3', () => 'other'),
          TenantScopeDeclarationError,
        )
        assert.equal(
          TenantScope.of('t2', () => TenantScope.current()?.tenantId),
          't2',
        )
      })
    })
  })

  test('inside a job dispatch the first of fixes the tenant: a later of with another one throws (#1013)', async ({
    assert,
  }) => {
    await within(TenantScope.ofCustomer('a1', 't1'))

    // One after the other: `t1`, then the platform (`null`) or another tenant.
    for (const other of [null, 't3']) {
      await assert.rejects(
        () =>
          JobDispatch.outsideRequest(async () => {
            TenantScope.of('t2', () => 'first')
            return TenantScope.of(other, () => 'second')
          }),
        TenantScopeDeclarationError,
      )
    }

    // The same tenant again, one after the other, still runs.
    const seen = await JobDispatch.outsideRequest(async () => {
      TenantScope.of('t2', () => 'first')
      return TenantScope.of('t2', () => TenantScope.current()?.tenantId)
    })
    assert.equal(seen, 't2')

    // The platform first fixes the platform: a tenant afterwards throws.
    await assert.rejects(
      () =>
        JobDispatch.outsideRequest(async () => {
          TenantScope.of(null, () => 'first')
          return TenantScope.of('t2', () => 'second')
        }),
      TenantScopeDeclarationError,
    )

    // Each dispatch fixes its own tenant.
    assert.equal(
      await JobDispatch.outsideRequest(async () =>
        TenantScope.of('t3', () => TenantScope.current()?.tenantId),
      ),
      't3',
    )
  })

  test('a dispatch nested in another keeps the tenant the outer one fixed (#1013)', async ({
    assert,
  }) => {
    await within(TenantScope.ofCustomer('a1', 't1'))

    // Nested inside the outer `of`, and after it, the inner dispatch cannot open another tenant.
    await assert.rejects(
      () =>
        JobDispatch.outsideRequest(async () =>
          TenantScope.of('t2', () =>
            JobDispatch.outsideRequest(async () =>
              TenantScope.of('t3', () => 'other'),
            ),
          ),
        ),
      TenantScopeDeclarationError,
    )
    await assert.rejects(
      () =>
        JobDispatch.outsideRequest(async () => {
          TenantScope.of('t2', () => 'first')
          return JobDispatch.outsideRequest(async () =>
            TenantScope.of(null, () => 'other'),
          )
        }),
      TenantScopeDeclarationError,
    )

    // The same tenant still runs in the inner dispatch.
    const seen = await JobDispatch.outsideRequest(async () =>
      TenantScope.of('t2', () =>
        JobDispatch.outsideRequest(async () =>
          TenantScope.of('t2', () => TenantScope.current()?.tenantId),
        ),
      ),
    )
    assert.equal(seen, 't2')
  })

  test('a dispatch from a process outside any request may still declare system', async ({
    assert,
  }) => {
    const seen = await JobDispatch.outsideRequest(async () =>
      TenantScope.system(() => TenantScope.current()),
    )

    assert.isNull(seen)
  })
})

/**
 * A real request through `server.handle` (the http-server's own async local storage, not a stub),
 * with the kit's first server middleware: leaving the framework's context does not leave the
 * request mark (DECISIONS.md #1013).
 */
test.group('TenantScope inside a real request (#1013)', () => {
  test('runOutsideContext does not open system nor of another tenant inside a request', async ({
    assert,
  }) => {
    const every = () => 'every tenant'
    const outcome = (attempt: () => unknown): string => {
      try {
        attempt()

        return 'ran'
      } catch (error) {
        if (error instanceof TenantScopeDeclarationError) return 'refused'

        return String(error)
      }
    }
    const server = new ServerFactory()
      // The booted application: its container builds the middleware, as in `bin/server.ts`.
      .merge({ app, config: { useAsyncLocalStorage: true } })
      .create()
    server.use([() => import('#middleware/tenant-request.middleware')])
    server.getRouter().get('/probe', async () => ({
      inRequest: HttpContext.get() !== null,
      system: outcome(() => TenantScope.system(every)),
      outsideSystem: HttpContext.runOutsideContext(() =>
        outcome(() => TenantScope.system(every)),
      ),
      outsideOf: HttpContext.runOutsideContext(() =>
        outcome(() => TenantScope.of('another-tenant', every)),
      ),
      outsideLater: await new Promise<string>((resolve) => {
        HttpContext.runOutsideContext(() => {
          setTimeout(() => {
            resolve(outcome(() => TenantScope.system(every)))
          }, 0)
        })
      }),
    }))
    await server.boot()
    const http = createServer((request, response) => {
      void server.handle(request, response)
    })
    await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve))

    try {
      const address = http.address()
      if (address === null || typeof address === 'string')
        throw new Error('the probe server has no port')
      const response = await fetch(`http://127.0.0.1:${address.port}/probe`)

      assert.deepEqual(await response.json(), {
        inRequest: true,
        system: 'refused',
        outsideSystem: 'refused',
        outsideOf: 'refused',
        outsideLater: 'refused',
      })
    } finally {
      await new Promise((resolve) => http.close(resolve))
    }
  })
})
