import { randomUUID } from 'node:crypto'

import type { ApiClient, ApiResponse } from '@japa/api-client'
import { test } from '@japa/runner'

import { ErrorEnvelope, PERMISSIONS } from '@maiyu/shared'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import {
  authenticate,
  authenticateAsAdministrator,
  authenticateAsCustomer,
  authenticateAsNonStaff,
  authenticateAsPlatformAdministrator,
  authenticateAsPlatformOwner,
  body,
  resetDatabase,
  type Session,
} from '#tests/http-fixtures'
import { PermissionFixtures } from '#tests/permission-fixtures'
import { NO_NON_STAFF_ROLE, ROLE_FIXTURES } from '#tests/role-fixtures'
import { loginOf } from '#tests/users-fixtures'

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete'
type Route = readonly [method: Method, path: string]

const ID = randomUUID()

/** `/platform/*`: the platform owner alone, before (`platform()`) and now (`owner()`). */
const PLATFORM: ReadonlyArray<Route> = [
  ['post', '/platform/cities'],
  ['put', `/platform/cities/${ID}`],
  ['delete', `/platform/cities/${ID}`],
  ['get', '/platform/overview'],
  ['post', '/platform/tenants'],
  ['put', `/platform/tenants/${ID}`],
  ['put', `/platform/tenants/${ID}/members`],
  ['delete', `/platform/members/${ID}`],
]

/** `/administration/users/*`: the platform's staff, the owner and its administrator. */
const USERS: ReadonlyArray<Route> = [
  ['get', '/administration/users'],
  ['post', '/administration/users'],
  ['patch', '/administration/users/bulk-update'],
  ['get', `/administration/users/${ID}`],
  ['put', `/administration/users/${ID}`],
  ['patch', `/administration/users/${ID}/archive`],
  ['patch', `/administration/users/${ID}/unarchive`],
  ['delete', `/administration/users/${ID}`],
]

/**
 * Who reaches each kit route that is guarded above the record (`_standards/backend.md` §4.14, the
 * equivalence table; DECISIONS.md #1237): for every role an account had before the routes moved
 * from the role to the permission, the same answer of the guard, route by route. The requests
 * carry no body and an id nobody has, so an account the guard lets in stops at the validator or at
 * the record (422, 404) and writes nothing; the one it refuses gets the guard's own 403.
 */
class Access {
  static send(
    client: ApiClient,
    session: Session,
    [method, path]: Route,
  ): Promise<ApiResponse> {
    return client[method](path).cookies(session)
  }

  /** The routes of `routes` whose guard refused the session, as `METHOD path`. */
  static async refused(
    client: ApiClient,
    session: Session,
    routes: ReadonlyArray<Route>,
  ): Promise<string[]> {
    const refused: string[] = []
    for (const route of routes) {
      const response = await Access.send(client, session, route)
      const denied =
        response.status() === 403 &&
        body(response, ErrorEnvelope).code === 'ACCESS_DENIED'
      if (denied) refused.push(Access.label(route))
    }

    return refused
  }

  /** The routes of `routes` that answered 401 or 403 to the session, whatever the code. */
  static async closed(
    client: ApiClient,
    session: Session,
    routes: ReadonlyArray<Route>,
  ): Promise<string[]> {
    const closed: string[] = []
    for (const route of routes) {
      const response = await Access.send(client, session, route)
      if ([401, 403].includes(response.status()))
        closed.push(`${Access.label(route)} ${response.status()}`)
    }

    return closed
  }

  static label([method, path]: Route): string {
    return `${method.toUpperCase()} ${path}`
  }

  static labels(routes: ReadonlyArray<Route>): string[] {
    return routes.map((route) => Access.label(route))
  }
}

test.group('kit routes > access by the role each account had', (group) => {
  group.each.setup(() => resetDatabase())

  test('the platform owner enters every platform and accounts route', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformOwner(client)

    assert.deepEqual(
      await Access.closed(client, session, [...PLATFORM, ...USERS]),
      [],
    )
  })

  test('the platform administrator enters the accounts and none of the platform routes', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsPlatformAdministrator(client)

    assert.deepEqual(await Access.closed(client, session, USERS), [])
    assert.deepEqual(
      await Access.refused(client, session, PLATFORM),
      Access.labels(PLATFORM),
    )
  })

  test('the staff of a tenant enters none of them', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsAdministrator(client)

    assert.deepEqual(
      await Access.refused(client, session, [...PLATFORM, ...USERS]),
      Access.labels([...PLATFORM, ...USERS]),
    )
  })

  test('a member outside the staff enters none of them', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsNonStaff(client)

    assert.deepEqual(
      await Access.refused(client, session, [...PLATFORM, ...USERS]),
      Access.labels([...PLATFORM, ...USERS]),
    )
  }).skip(ROLE_FIXTURES.nonStaff === null, NO_NON_STAFF_ROLE)

  test('an account with no membership enters none of them', async ({
    client,
    assert,
  }) => {
    const session = await authenticateAsCustomer(client)

    assert.deepEqual(
      await Access.refused(client, session, [...PLATFORM, ...USERS]),
      Access.labels([...PLATFORM, ...USERS]),
    )
  })

  test('a group with every permission does not open the platform routes: they are the owner own', async ({
    client,
    assert,
  }) => {
    const user = await UserFactory.create()
    await PermissionFixtures.join(
      user.id,
      await PermissionFixtures.group(PERMISSIONS),
    )
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)

    assert.deepEqual(
      await Access.refused(client, session, PLATFORM),
      Access.labels(PLATFORM),
    )
  })

  test('without a session every one of them is 401', async ({
    client,
    assert,
  }) => {
    for (const [method, path] of [...PLATFORM, ...USERS]) {
      const response = await client[method](path)

      assert.equal(response.status(), 401, `${method} ${path}`)
    }
  })
})
