import {
  HttpContextFactory,
  RequestFactory,
} from '@adonisjs/core/factories/http'
import i18nManager from '@adonisjs/i18n/services/main'
import { test } from '@japa/runner'

import {
  BASE_LOCALE,
  PLATFORM_ROLE,
  STAFF_USER_ROLES,
  USER_ROLES,
  type PlatformRole,
  type UserRole,
} from '@maiyu/shared'

import HTTPException from '#exceptions/http.exception'
import StaffMiddleware from '#middleware/staff.middleware'
import { ROLE_FIXTURES } from '#tests/role-fixtures'

type Outcome = {
  readonly status: number
  readonly code: string | null
  readonly nextCalls: number
}

const PASSED: Outcome = { status: 200, code: null, nextCalls: 1 }
const DENIED: Outcome = { status: 403, code: 'ACCESS_DENIED', nextCalls: 0 }

/** The middleware alone, with the platform role and the tenant role (or none) on the actor. */
class StaffRun {
  static async of(
    platformRole: PlatformRole,
    tenantRole: UserRole | null,
  ): Promise<Outcome> {
    const context = new HttpContextFactory()
      .merge({ request: new RequestFactory().create() })
      .create()
    context.i18n = i18nManager.locale(BASE_LOCALE)
    context.actor = {
      id: 'user-1',
      email: 'pessoa@mail.com',
      phone: null,
      platformRole,
      tenant: null,
      avatarId: null,
    }
    if (tenantRole)
      context.actor.tenant = {
        id: 'tenant-1',
        cityId: 'city-1',
        role: tenantRole,
        childIds: [],
      }
    let nextCalls = 0

    try {
      await new StaffMiddleware().handle(
        context,
        async () => {
          nextCalls += 1
        },
        { roles: STAFF_USER_ROLES },
      )
    } catch (error) {
      if (error instanceof HTTPException)
        return { status: error.status, code: error.code, nextCalls }
      throw error
    }

    return { status: 200, code: null, nextCalls }
  }
}

test.group('middleware > staff (unit)', () => {
  test('the tenant staff passes', async ({ assert }) => {
    for (const role of STAFF_USER_ROLES)
      assert.deepEqual(await StaffRun.of(PLATFORM_ROLE.USER, role), PASSED)
  })

  test('the platform staff passes with no tenant role', async ({ assert }) => {
    assert.deepEqual(await StaffRun.of(PLATFORM_ROLE.OWNER, null), PASSED)
    assert.deepEqual(
      await StaffRun.of(PLATFORM_ROLE.ADMINISTRATOR, null),
      PASSED,
    )
  })

  test('a member outside the staff, and an account with no role, get 403', async ({
    assert,
  }) => {
    const outside = USER_ROLES.find((role) => !STAFF_USER_ROLES.includes(role))
    if (outside)
      assert.deepEqual(await StaffRun.of(PLATFORM_ROLE.USER, outside), DENIED)
    assert.deepEqual(await StaffRun.of(PLATFORM_ROLE.USER, null), DENIED)
  })

  test('the role fixtures name a staff role the guard admits', async ({
    assert,
  }) => {
    assert.deepEqual(
      await StaffRun.of(PLATFORM_ROLE.USER, ROLE_FIXTURES.staff),
      PASSED,
    )
  })
})
