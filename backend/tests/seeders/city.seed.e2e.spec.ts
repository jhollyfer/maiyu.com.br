import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

import { SEED_CITIES } from '#database/data/cities'
import City from '#models/city'
import Tenant from '#models/tenant'
import { resetDatabase } from '#tests/http-fixtures'
import { FIXTURE_CITIES } from '#tests/tenants-fixtures'

/** `db:seed` with the project's list (DECISIONS.md #849): it runs on every deploy, so it is idempotent. */
test.group('seeders > city', (group) => {
  group.each.setup(() => resetDatabase())

  /**
   * Empties the cities the project's `TENANT_PROJECT.seed` does not hold on to: a seeded tenant keeps
   * its city (`tenants_city_id_foreign`), and the spec has to hold with `seed: null` and with a seed.
   * The kept city keeps its mark too: the seed has to put the default back on a city that is there.
   */
  async function clearCities(): Promise<void> {
    await City.query()
      .whereNotIn('id', Tenant.query().select('cityId'))
      .delete()
  }

  test('marks the default on a city that is already there without it', async ({
    assert,
  }) => {
    await clearCities()
    await City.query().update({ isDefault: false })
    await testUtils.db().seed()

    const defaults = await City.query().where('isDefault', true)

    assert.deepEqual(
      defaults.map((city) => city.slug),
      SEED_CITIES.filter((city) => city.isDefault).map((city) => city.slug),
    )
  })

  test('creates every city of the project once, with its default', async ({
    assert,
  }) => {
    await clearCities()
    await testUtils.db().seed()
    await testUtils.db().seed()

    const rows = await City.query().orderBy('slug')
    const defaults = rows.filter((city) => city.isDefault)

    assert.deepEqual(
      rows.map((city) => city.slug),
      SEED_CITIES.map((city) => city.slug).sort(),
    )
    assert.isAtMost(defaults.length, 1)
    assert.deepEqual(
      defaults.map((city) => city.slug),
      SEED_CITIES.filter((city) => city.isDefault).map((city) => city.slug),
    )
  })

  test('does not take the default back from the one the owner chose', async ({
    assert,
  }) => {
    await clearCities()
    await City.query().update({ isDefault: false })
    await City.create({
      ...FIXTURE_CITIES[1],
      slug: 'cidade-do-dono',
      isDefault: true,
    })
    await testUtils.db().seed()

    const defaults = await City.query().where('isDefault', true)

    assert.deepEqual(
      defaults.map((city) => city.slug),
      ['cidade-do-dono'],
    )
  })
})
