import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

import { DemoProject } from '#database/demo/demo.project'
import env from '#start/env'
import { DemoFixtures } from '#tests/demo-fixtures'
import { resetDatabase } from '#tests/http-fixtures'

const PASSWORD = 'demo-password-16-chars'

/**
 * The demonstration proves it exists (`_standards/backend.md` §7, DECISIONS.md #1115): a project
 * whose `DemoProject.ready()` answers `{ ok: true }` has a `DemoProject.seed` that writes. The
 * seeders run twice over an emptied database, first without the key and then with it, and the
 * difference is what the demonstration created; outside the kit's own tables (accounts, tenants,
 * memberships, images) at least one table has to grow. adacaibs answered `ok: true` over an empty
 * `seed`: accounts and a tenant with no notice, event or album (mapa 08 §8).
 *
 * A project that answers `{ ok: false, reason }` claims nothing, and the seeder skips everything
 * (`demo.seed.e2e.spec.ts`): here it only has to say why. Which entities the seed covers, one
 * record of each, stays with the review: the spec cannot know which tables are entities.
 */
test.group('seeders > demo project', (group) => {
  group.each.setup(async () => {
    const teardown = await resetDatabase()

    return async () => {
      env.set('SEED_DEMO_PASSWORD', '')
      await teardown()
    }
  })

  test('a project that says ready has a seed that creates a record of the product', async ({
    assert,
  }) => {
    const readiness = DemoProject.ready()
    if (!readiness.ok) {
      assert.isNotEmpty(readiness.reason.trim())
      return
    }

    const before = await DemoFixtures.rowCounts()
    env.set('SEED_DEMO_PASSWORD', PASSWORD)
    await testUtils.db().seed()
    const after = await DemoFixtures.rowCounts()

    assert.isNotEmpty(
      DemoFixtures.productTablesGrown(before, after),
      'DemoProject.ready() answers ok and DemoProject.seed created no record: write the seed or answer { ok: false, reason }',
    )
  })

  test('a row in an account, tenant or image table is not a record of the product', ({
    assert,
  }) => {
    const before = { users: 1, tenants: 0, storages: 0, notices: 0, events: 2 }

    assert.deepEqual(
      DemoFixtures.productTablesGrown(before, {
        users: 5,
        tenants: 2,
        storages: 1,
        notices: 0,
        events: 2,
      }),
      [],
    )
    assert.deepEqual(
      DemoFixtures.productTablesGrown(before, { ...before, notices: 1 }),
      ['notices'],
    )
  })
})
