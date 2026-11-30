import {
  HttpContextFactory,
  RequestFactory,
} from '@adonisjs/core/factories/http'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import {
  BASE_LOCALE,
  PLATFORM_ROLE,
  type Actor,
  type PlatformRole,
} from '@maiyu/shared'

import { TenantScope } from '#core/tenant-scope'
import HTTPException from '#exceptions/http.exception'
import CustomerMiddleware from '#middleware/customer.middleware'
import { ROLE_FIXTURES } from '#tests/role-fixtures'

type Outcome = {
  readonly status: number
  readonly code: string | null
  readonly nextCalls: number
  readonly scope: TenantScope | undefined
}

/** The middleware alone, after the actor and the scope `auth.middleware.ts` would have set. */
class CustomerRun {
  static async of(actor: Actor | undefined): Promise<Outcome> {
    const context = new HttpContextFactory()
      .merge({ request: new RequestFactory().create() })
      .create()
    context.i18n = i18nManager.locale(BASE_LOCALE)
    if (actor) {
      context.actor = actor
      context.tenantScope = TenantScope.ofAccess(actor)
    }
    let nextCalls = 0

    try {
      await new CustomerMiddleware().handle(context, async () => {
        nextCalls += 1
      })
    } catch (error) {
      if (error instanceof HTTPException)
        return {
          status: error.status,
          code: error.code,
          nextCalls,
          scope: context.tenantScope,
        }
      throw error
    }

    return { status: 200, code: null, nextCalls, scope: context.tenantScope }
  }

  static readonly MEMBERSHIP: Actor['tenant'] = {
    id: 't1',
    cityId: 'c1',
    role: ROLE_FIXTURES.staff,
    childIds: [],
  }

  static actor(platformRole: PlatformRole, tenant: Actor['tenant']): Actor {
    return {
      id: 'user-1',
      email: 'pessoa@mail.com',
      phone: null,
      platformRole,
      tenant,
      avatarId: null,
    }
  }
}

test.group('middleware > customer (unit)', () => {
  const ACCOUNTS: ReadonlyArray<readonly [string, Actor]> = [
    [
      'an account with no membership',
      CustomerRun.actor(PLATFORM_ROLE.USER, null),
    ],
    [
      'a member of a store',
      CustomerRun.actor(PLATFORM_ROLE.USER, CustomerRun.MEMBERSHIP),
    ],
    ['the platform owner', CustomerRun.actor(PLATFORM_ROLE.OWNER, null)],
    [
      'the platform staff',
      CustomerRun.actor(PLATFORM_ROLE.ADMINISTRATOR, null),
    ],
  ]

  for (const [label, actor] of ACCOUNTS) {
    test(`${label} passes once, in the scope of its own account`, async ({
      assert,
    }) => {
      const outcome = await CustomerRun.of(actor)

      assert.equal(outcome.status, 200)
      assert.equal(outcome.nextCalls, 1)
      assert.isTrue(outcome.scope?.customer)
      assert.isTrue(outcome.scope?.owns(actor.id))
      assert.isFalse(outcome.scope?.owns('another-account') ?? true)
    })
  }

  test('a member keeps no tenant: it neither reads nor writes the store through it', async ({
    assert,
  }) => {
    const { scope } = await CustomerRun.of(
      CustomerRun.actor(PLATFORM_ROLE.USER, CustomerRun.MEMBERSHIP),
    )

    assert.isNull(scope?.tenantId)
    assert.deepEqual(scope?.tenantIds(), [])
    assert.isFalse(scope?.canRead('t1') ?? true)
    assert.isFalse(scope?.canWrite('t1') ?? true)
    assert.isFalse(scope?.canReadOwned('t1', 'another-account') ?? true)
    assert.isNull(scope?.customerTarget())
  })

  test('no actor is 401 and runs nothing', async ({ assert }) => {
    const outcome = await CustomerRun.of(undefined)

    assert.equal(outcome.status, 401)
    assert.equal(outcome.code, 'AUTHENTICATION_REQUIRED')
    assert.equal(outcome.nextCalls, 0)
  })
})
