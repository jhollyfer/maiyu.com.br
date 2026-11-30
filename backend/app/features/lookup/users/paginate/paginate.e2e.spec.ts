import { test } from '@japa/runner'

import { LookupUserResponse, z } from '@maiyu/shared'

import { UserFactory } from '#database/factories/user.factory'
import {
  authenticateAsCustomer,
  authenticateAsPlatformOwner,
  body,
  keysOf,
  rawItems,
  resetDatabase,
  signInWithFactory,
} from '#tests/http-fixtures'
import { ROLE_FIXTURES } from '#tests/role-fixtures'
import { Tenants } from '#tests/tenants-fixtures'

const Page = z.object({ data: z.array(LookupUserResponse) })

test.group('lookup/users > paginate', (group) => {
  group.each.setup(() => resetDatabase())

  test('a member of tenant A sees the live, active members of A by name, never those of B', async ({
    client,
    assert,
  }) => {
    const tenantA = await Tenants.create()
    const tenantB = await Tenants.create()
    const { user: me, session } = await signInWithFactory(
      client,
      'staff',
      tenantA,
    )
    const colleague = await UserFactory.merge({ name: 'Ana Colega' }).create()
    const away = await UserFactory.merge({
      name: 'Ana Inativa',
      status: 'INACTIVE',
    }).create()
    const stranger = await UserFactory.merge({ name: 'Ana Outra' }).create()
    await Tenants.addMember(colleague, tenantA, ROLE_FIXTURES.staff)
    await Tenants.addMember(away, tenantA, ROLE_FIXTURES.staff)
    await Tenants.addMember(stranger, tenantB, ROLE_FIXTURES.staff)

    const all = await client.get('/lookup/users').cookies(session)
    const search = await client
      .get('/lookup/users')
      .qs({ search: 'colega' })
      .cookies(session)

    all.assertStatus(200)
    assert.sameMembers(
      body(all, Page).data.map((item) => item.id),
      [me.id, colleague.id],
    )
    assert.deepEqual(
      body(search, Page).data.map((item) => item.id),
      [colleague.id],
    )
    assert.deepEqual(keysOf(rawItems(all, 'data')[0]), ['id', 'name'])
  })

  test('the search reads the name only: an e-mail finds nobody', async ({
    client,
    assert,
  }) => {
    const tenant = await Tenants.create()
    const { session } = await signInWithFactory(client, 'staff', tenant)
    const colleague = await UserFactory.merge({
      email: 'segredo@mail.com',
    }).create()
    await Tenants.addMember(colleague, tenant, ROLE_FIXTURES.staff)

    const response = await client
      .get('/lookup/users')
      .qs({ search: 'segredo' })
      .cookies(session)

    assert.deepEqual(body(response, Page).data, [])
  })

  test('a session with no tenant gets an empty page, and no session is 401', async ({
    client,
    assert,
  }) => {
    await UserFactory.createMany(3)

    const customer = await client
      .get('/lookup/users')
      .cookies(await authenticateAsCustomer(client))
    const owner = await client
      .get('/lookup/users')
      .cookies(await authenticateAsPlatformOwner(client))
    const anonymous = await client.get('/lookup/users')

    assert.deepEqual(body(customer, Page).data, [])
    assert.deepEqual(body(owner, Page).data, [])
    anonymous.assertStatus(401)
  })
})
