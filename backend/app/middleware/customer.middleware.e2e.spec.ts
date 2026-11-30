import router from '@adonisjs/core/services/router'
import { test } from '@japa/runner'

import { FACTORY_PASSWORD, UserFactory } from '#database/factories/user.factory'
import Storage from '#models/storage'
import CustomerScoped from '#repositories/shared/customer-scoped'
import { middleware } from '#start/kernel'
import {
  authenticate,
  rawItems,
  resetDatabase,
  signInWithFactory,
} from '#tests/http-fixtures'
import { storageRow } from '#tests/storages-fixtures'
import { loginOf } from '#tests/users-fixtures'

const ROUTE = '/__test/customer'

/**
 * A route that only exists for this spec: the buyer's own rows, read through `CustomerScoped` in
 * the scope `customer()` leaves, so what comes back is what any customer route of the project reads.
 */
router
  .get(ROUTE, async () => {
    const rows = await CustomerScoped.readable(Storage.query())

    return { items: rows.map((row) => ({ id: row.id })) }
  })
  .use([middleware.auth(), middleware.customer()])

/**
 * The guard through the real kernel and the real Postgres: any authenticated account is let in
 * (whoever sells also buys), and the data is always the account's own, never the store's
 * (DECISIONS.md #846).
 */
test.group('middleware > customer (e2e)', (group) => {
  group.each.setup(() => resetDatabase())

  test('an account with no membership is 200 and sees only its own rows', async ({
    client,
    assert,
  }) => {
    const user = await UserFactory.create()
    const other = await UserFactory.create()
    const mine = await storageRow({ customerId: user.id })
    await storageRow({ customerId: other.id })
    await storageRow({ customerId: null })
    const session = await authenticate(client, loginOf(user), FACTORY_PASSWORD)

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(200)
    assert.deepEqual(rawItems(response, 'items'), [{ id: mine.id }])
  })

  test('the owner of a store is 200 and sees only what it owns, not the store or its customers', async ({
    client,
    assert,
  }) => {
    const { user, session } = await signInWithFactory(client, 'staff')
    const customer = await UserFactory.create()
    const mine = await storageRow({ customerId: user.id })
    await storageRow({ customerId: customer.id })
    await storageRow({ customerId: null })

    const response = await client.get(ROUTE).cookies(session)

    response.assertStatus(200)
    assert.deepEqual(rawItems(response, 'items'), [{ id: mine.id }])
  })

  test('the anonymous visitor is 401', async ({ client }) => {
    const response = await client.get(ROUTE)

    response.assertStatus(401)
  })
})
