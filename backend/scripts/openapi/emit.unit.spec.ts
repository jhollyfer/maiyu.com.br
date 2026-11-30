import { test } from '@japa/runner'

import {
  KIT_PERMISSION,
  PLATFORM_ROLE,
  PLATFORM_STAFF_ROLES,
  STAFF_USER_ROLES,
} from '@maiyu/shared'

import {
  buildOperation,
  readProtection,
  requestShape,
  securityOf,
} from './emit.ts'
import { forbiddenDescription, isGuarded } from './errors.ts'

import {
  IdentifierValidator,
  PaginationValidator,
  Rule,
  vine,
} from '#core/validator'
import SilentAuthMiddleware from '#middleware/silent-auth.middleware'

/**
 * What the generator publishes as the input of an operation (`DECISIONS.md` #375). The
 * archive and delete actions read only `IdentifierValidator`: the `:id` is the whole input,
 * and the document must not ask a client for a `params` query parameter nor for a body.
 */
test.group('openapi:generate > request shape (unit)', () => {
  const input = {
    operationId: 'test',
    pathParams: ['id'],
  }

  for (const method of ['delete', 'patch', 'post', 'get']) {
    test(`${method} with IdentifierValidator: only the path parameter, no body`, ({
      assert,
    }) => {
      const shape = requestShape(
        { body: IdentifierValidator },
        { ...input, method },
        [],
      )

      assert.deepEqual(
        shape.parameters.map(({ name, in: location, required }) => ({
          name,
          location,
          required,
        })),
        [{ name: 'id', location: 'path', required: true }],
      )
      assert.isUndefined(shape.body)
    })
  }

  test('IdentifierValidator read from the query string is still the route, not a query parameter', ({
    assert,
  }) => {
    const shape = requestShape(
      { query: IdentifierValidator },
      { ...input, method: 'delete' },
      [],
    )

    assert.deepEqual(
      shape.parameters.map(({ name, in: location }) => `${location}:${name}`),
      ['path:id'],
    )
    assert.isUndefined(shape.body)
  })

  test('the path parameter keeps the uuid format of the validator', ({
    assert,
  }) => {
    const [id] = requestShape(
      { body: IdentifierValidator },
      { ...input, method: 'delete' },
      [],
    ).parameters

    assert.equal(id?.schema.format, 'uuid')
  })

  test('params and body: the route goes to the path, the rest to the body', ({
    assert,
  }) => {
    const shape = requestShape(
      {
        body: vine.create({
          ...Rule.identifierParams(),
          title: vine.string().maxLength(10),
        }),
      },
      { ...input, method: 'patch' },
      [],
    )

    assert.deepEqual(
      shape.parameters.map(({ name, in: location }) => `${location}:${name}`),
      ['path:id'],
    )
    assert.deepEqual(Object.keys(shape.body?.properties ?? {}), ['title'])
    assert.notInclude(shape.body?.required ?? [], 'params')
  })

  test('a GET listing: the query fields stay optional', ({ assert }) => {
    const shape = requestShape(
      { body: PaginationValidator },
      { operationId: 'test', pathParams: [], method: 'get' },
      [],
    )

    assert.isUndefined(shape.body)
    assert.isTrue(shape.parameters.every((each) => each.in === 'query'))
    assert.isTrue(shape.parameters.every((each) => !each.required))
  })
})

test.group('openapi:generate > session of an operation (unit)', () => {
  // The same shape `route.middleware.all()` returns for a named middleware, with the real class.
  const entry = (name: string) => ({
    name,
    args: [],
    reference: SilentAuthMiddleware,
    handle: () => Promise.resolve(),
  })

  test('silentAuth alone makes the session optional', async ({ assert }) => {
    const protection = await readProtection([entry('silentAuth')])

    assert.isTrue(protection.optional)
    assert.isFalse(protection.authenticated)
  })

  test('auth beats silentAuth, in either order', async ({ assert }) => {
    for (const chain of [
      [entry('silentAuth'), entry('auth')],
      [entry('auth'), entry('silentAuth')],
    ]) {
      const protection = await readProtection(chain)

      assert.isTrue(protection.authenticated)
      assert.isFalse(protection.optional)
    }
  })

  // `middleware.<name>(x)` stores `args: x`, the one argument itself and not a list of arguments
  // (@adonisjs/http-server, `defineNamedMiddleware`): `role([..])` carries the array and
  // `platform({ roles })` the object. `platform()` has no `args` at runtime.
  const guard = (name: string, args: unknown = undefined) => ({
    ...entry(name),
    args,
  })

  test('platform() without roles is the owner only', async ({ assert }) => {
    const protection = await readProtection([guard('auth'), guard('platform')])

    assert.deepEqual(protection.roles, ['OWNER'])
  })

  test('staff({ roles }) publishes the tenant roles and the platform staff, once each', async ({
    assert,
  }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('staff', { roles: STAFF_USER_ROLES }),
    ])

    assert.deepEqual(protection.roles, [
      ...new Set([...STAFF_USER_ROLES, ...PLATFORM_STAFF_ROLES]),
    ])
  })

  test('platform({ roles }) publishes the roles passed', async ({ assert }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('platform', { roles: PLATFORM_STAFF_ROLES }),
    ])

    assert.deepEqual(protection.roles, [...PLATFORM_STAFF_ROLES])
  })

  test('platform({ roles }) with the literal list publishes it too', async ({
    assert,
  }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('platform', {
        roles: [PLATFORM_ROLE.OWNER, PLATFORM_ROLE.ADMINISTRATOR],
      }),
    ])

    assert.deepEqual(protection.roles, [
      PLATFORM_ROLE.OWNER,
      PLATFORM_ROLE.ADMINISTRATOR,
    ])
  })

  test('platform({ roles }) inside nested groups intersects', async ({
    assert,
  }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('platform', {
        roles: [PLATFORM_ROLE.OWNER, PLATFORM_ROLE.ADMINISTRATOR],
      }),
      guard('platform', { roles: [PLATFORM_ROLE.ADMINISTRATOR] }),
    ])

    assert.deepEqual(protection.roles, [PLATFORM_ROLE.ADMINISTRATOR])
  })

  test('customer() has its own label', async ({ assert }) => {
    const protection = await readProtection([guard('auth'), guard('customer')])

    assert.deepEqual(protection.roles, ['customer'])
  })

  test('platform nested with role intersects the lists', async ({ assert }) => {
    const protection = await readProtection([
      guard('platform', { roles: PLATFORM_STAFF_ROLES }),
      guard('role', ['OWNER']),
    ])

    assert.deepEqual(protection.roles, ['OWNER'])
  })

  test('neither middleware leaves the route anonymous', async ({ assert }) => {
    const protection = await readProtection([])

    assert.isFalse(protection.authenticated)
    assert.isFalse(protection.optional)
    assert.deepEqual(protection.permissions, [])
    assert.isFalse(protection.owner)
  })

  test('can(<slug>) publishes the permission, and no role', async ({
    assert,
  }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('can', KIT_PERMISSION.USERS_MANAGE),
    ])

    assert.deepEqual(protection.permissions, [KIT_PERMISSION.USERS_MANAGE])
    assert.deepEqual(protection.roles, [])
    assert.isFalse(protection.owner)
  })

  test('the can() of the group and the one of the route are both required, once each', async ({
    assert,
  }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('can', KIT_PERMISSION.GROUPS_MANAGE),
      guard('can', KIT_PERMISSION.USERS_MANAGE),
      guard('can', KIT_PERMISSION.GROUPS_MANAGE),
    ])

    assert.deepEqual(protection.permissions, [
      KIT_PERMISSION.GROUPS_MANAGE,
      KIT_PERMISSION.USERS_MANAGE,
    ])
  })

  test('can() with no slug publishes nothing: the type refuses it before', async ({
    assert,
  }) => {
    const protection = await readProtection([guard('auth'), guard('can')])

    assert.deepEqual(protection.permissions, [])
  })

  test('owner() marks the route as the platform owner own, with no role list', async ({
    assert,
  }) => {
    const protection = await readProtection([guard('auth'), guard('owner')])

    assert.isTrue(protection.owner)
    assert.deepEqual(protection.roles, [])
    assert.deepEqual(protection.permissions, [])
  })

  test('a role of the project and a can() on the same chain are both kept', async ({
    assert,
  }) => {
    const protection = await readProtection([
      guard('auth'),
      guard('role', [...STAFF_USER_ROLES]),
      guard('can', KIT_PERMISSION.AUDIT_LOGS_READ),
    ])

    assert.deepEqual(protection.roles, [...STAFF_USER_ROLES])
    assert.deepEqual(protection.permissions, [KIT_PERMISSION.AUDIT_LOGS_READ])
  })
})

test.group('openapi:generate > the 403 of a guarded route (unit)', () => {
  test('names the permission, the owner or the roles the chain requires', ({
    assert,
  }) => {
    assert.include(
      forbiddenDescription({
        roles: [],
        permissions: [KIT_PERMISSION.USERS_MANAGE],
        owner: false,
      }),
      KIT_PERMISSION.USERS_MANAGE,
    )
    assert.match(
      forbiddenDescription({ roles: [], permissions: [], owner: true }),
      /dona da plataforma/,
    )
    assert.include(
      forbiddenDescription({
        roles: PLATFORM_STAFF_ROLES,
        permissions: [],
        owner: false,
      }),
      PLATFORM_STAFF_ROLES.join(', '),
    )
  })

  test('a chain with no guard keeps the plain sentence', ({ assert }) => {
    const plain = forbiddenDescription({
      roles: [],
      permissions: [],
      owner: false,
    })

    assert.notInclude(plain, 'Exige')
  })

  test('isGuarded: a role list, a permission or the owner mark', ({
    assert,
  }) => {
    const open = { roles: [], permissions: [], owner: false }

    assert.isFalse(isGuarded(open))
    assert.isTrue(isGuarded({ ...open, roles: ['OWNER'] }))
    assert.isTrue(
      isGuarded({ ...open, permissions: [KIT_PERMISSION.GROUPS_MANAGE] }),
    )
    assert.isTrue(isGuarded({ ...open, owner: true }))
  })
})

/**
 * What `authz:check` reads from the document (DECISIONS.md #1235): the guard of the chain, in its
 * own fields of the operation, and the 403 it answers.
 */
test.group('openapi:generate > guard published on the operation (unit)', () => {
  type Chain = Parameters<typeof buildOperation>[1]['protection']
  const session: Chain = {
    authenticated: true,
    optional: false,
    roles: [],
    permissions: [],
    owner: false,
    throttled: false,
  }
  const operationOf = (protection: Chain) =>
    buildOperation(
      { summary: 'Test', tag: 'Test', responses: {}, errors: new Map() },
      {
        method: 'get',
        operationId: 'test',
        path: '/test',
        pathParams: [],
        protection,
      },
      {},
      [],
    )

  test('a can() on the chain is published as x-permissions, with the 403', ({
    assert,
  }) => {
    const operation = operationOf({
      ...session,
      permissions: [KIT_PERMISSION.USERS_MANAGE],
    })

    assert.deepEqual(operation['x-permissions'], [KIT_PERMISSION.USERS_MANAGE])
    assert.isUndefined(operation['x-owner'])
    assert.isUndefined(operation['x-roles'])
    assert.include(
      operation.responses['403']?.description ?? '',
      KIT_PERMISSION.USERS_MANAGE,
    )
  })

  test('owner() on the chain is published as x-owner, with the 403', ({
    assert,
  }) => {
    const operation = operationOf({ ...session, owner: true })

    assert.isTrue(operation['x-owner'])
    assert.isUndefined(operation['x-permissions'])
    assert.property(operation.responses, '403')
  })

  test('a route of any account publishes no guard field and no 403', ({
    assert,
  }) => {
    const operation = operationOf(session)

    assert.isUndefined(operation['x-permissions'])
    assert.isUndefined(operation['x-owner'])
    assert.isUndefined(operation['x-roles'])
    assert.notProperty(operation.responses, '403')
  })
})

test.group('openapi:generate > security emitted for the session (unit)', () => {
  test('optional session is the cookie alternative plus the empty one', ({
    assert,
  }) => {
    assert.deepEqual(securityOf({ authenticated: false, optional: true }), [
      { cookieAuth: [] },
      {},
    ])
  })

  test('required session is the cookie alone, and none is absent', ({
    assert,
  }) => {
    assert.deepEqual(securityOf({ authenticated: true, optional: false }), [
      { cookieAuth: [] },
    ])
    assert.isUndefined(securityOf({ authenticated: false, optional: false }))
  })
})
