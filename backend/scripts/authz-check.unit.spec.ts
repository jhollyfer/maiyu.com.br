import { test } from '@japa/runner'

import { KIT_PERMISSION } from '@maiyu/shared'

import { AuthzCheck } from './authz-check.ts'

import { ROLE_FIXTURES } from '#tests/role-fixtures'

test.group('authz:check > comparison with the baseline', () => {
  const check = new AuthzCheck()

  test('when the chain is equal, is not a finding', ({ assert }) => {
    const chain = {
      'GET /account': 'authenticated',
      'GET /storefront/notices': 'anonymous',
    }

    assert.deepEqual(check.compare(chain, { ...chain }), [])
  })

  test('when a role changes, is a §4.6 finding, in the baseline file', ({
    assert,
  }) => {
    const { staff } = ROLE_FIXTURES
    const [finding] = check.compare(
      { 'DELETE /administrator/notices/{id}': staff },
      { 'DELETE /administrator/notices/{id}': `${staff}, EDITOR` },
    )

    assert.equal(finding?.file, 'app/core/openapi/authz-baseline.json')
    assert.equal(finding?.rule, 'authorization-chain-changed')
    assert.equal(finding?.section, '4.6')
    assert.include(finding?.message ?? '', `${staff} -> ${staff}, EDITOR`)
  })

  test('when a route is new or removed, both are findings', ({ assert }) => {
    const findings = check.compare(
      { 'GET /a': 'anonymous' },
      { 'GET /b': 'authenticated' },
    )

    assert.lengthOf(findings, 2)
    assert.include(findings[0]?.message ?? '', 'removed route')
    assert.include(findings[1]?.message ?? '', 'new route')
  })
})

test.group('authz:check > protection class of an operation', () => {
  const check = new AuthzCheck()
  const session = { cookieAuth: [] }

  test('without security and roles is anonymous', ({ assert }) => {
    assert.equal(check.protectionOf({}), AuthzCheck.ANONYMOUS)
    assert.equal(check.protectionOf({ security: [] }), AuthzCheck.ANONYMOUS)
  })

  test('with a required session and no role is authenticated', ({ assert }) => {
    assert.equal(
      check.protectionOf({ security: [session] }),
      AuthzCheck.AUTHENTICATED,
    )
  })

  test('with an empty alternative beside the session is optional, not authenticated', ({
    assert,
  }) => {
    assert.equal(
      check.protectionOf({ security: [session, {}] }),
      AuthzCheck.OPTIONAL,
    )
  })

  test('roles win over security, optional or not', ({ assert }) => {
    const { staff } = ROLE_FIXTURES

    assert.equal(
      check.protectionOf({ security: [session, {}], 'x-roles': [staff] }),
      staff,
    )
  })

  test('a can() is its own class, and two of them are both in it', ({
    assert,
  }) => {
    assert.equal(
      check.protectionOf({
        security: [session],
        'x-permissions': [KIT_PERMISSION.USERS_MANAGE],
      }),
      `can(${KIT_PERMISSION.USERS_MANAGE})`,
    )
    assert.equal(
      check.protectionOf({
        security: [session],
        'x-permissions': [
          KIT_PERMISSION.USERS_MANAGE,
          KIT_PERMISSION.GROUPS_MANAGE,
        ],
      }),
      `can(${KIT_PERMISSION.GROUPS_MANAGE}) & can(${KIT_PERMISSION.USERS_MANAGE})`,
    )
  })

  test('owner() is its own class, never authenticated', ({ assert }) => {
    assert.equal(
      check.protectionOf({ security: [session], 'x-owner': true }),
      AuthzCheck.OWNER,
    )
  })

  test('a guard beside a role list keeps both: the chain is an intersection', ({
    assert,
  }) => {
    const { staff } = ROLE_FIXTURES

    assert.equal(
      check.protectionOf({
        security: [session],
        'x-owner': true,
        'x-permissions': [KIT_PERMISSION.AUDIT_LOGS_READ],
        'x-roles': [staff],
      }),
      `owner & can(${KIT_PERMISSION.AUDIT_LOGS_READ}) & ${staff}`,
    )
  })

  test('a can() that left the route is a finding', ({ assert }) => {
    const before = check.protectionOf({
      security: [session],
      'x-permissions': [KIT_PERMISSION.GROUPS_MANAGE],
    })
    const after = check.protectionOf({ security: [session] })
    const [finding] = check.compare(
      { 'DELETE /administration/permission-groups/{id}': before },
      { 'DELETE /administration/permission-groups/{id}': after },
    )

    assert.include(
      finding?.message ?? '',
      `can(${KIT_PERMISSION.GROUPS_MANAGE}) -> authenticated`,
    )
  })

  test('a can() that changed its slug is a finding', ({ assert }) => {
    const [finding] = check.compare(
      { 'GET /a': `can(${KIT_PERMISSION.GROUPS_MANAGE})` },
      { 'GET /a': `can(${KIT_PERMISSION.USERS_MANAGE})` },
    )

    assert.equal(finding?.rule, 'authorization-chain-changed')
  })

  test('moving a route from authenticated to optional is a finding', ({
    assert,
  }) => {
    const [finding] = check.compare(
      { 'GET /storefront/cart': AuthzCheck.AUTHENTICATED },
      { 'GET /storefront/cart': AuthzCheck.OPTIONAL },
    )

    assert.include(finding?.message ?? '', 'authenticated -> optional')
  })
})
