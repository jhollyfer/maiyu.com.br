import hash from '@adonisjs/core/services/hash'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

import { ACTIVE_STATUS, PLATFORM_ROLE } from '@maiyu/shared'

import OwnerSeeder from '#database/seeders/user.seed'
import User from '#models/user'
import env from '#start/env'
import { resetDatabase } from '#tests/http-fixtures'

const EMAIL = 'owner-seed@example.org'
const PASSWORD = 'Owner-seed-password-1!'

type OwnerKey = 'SEED_OWNER_EMAIL' | 'SEED_OWNER_PASSWORD'

/**
 * The owner seed (`database/seeders/user.seed.ts`) runs on every deploy (DECISIONS.md #292, #329):
 * switched on by its two keys, never a throw that would fail the deploy, and never a reset of a
 * password the owner changed in the panel. From adacaibs `seeders.e2e.spec.ts`; the demonstration
 * has its own spec (`demo.seed.e2e.spec.ts`). The spec lives in `tests/seeders/`, never in
 * `database/seeders/`, where Lucid would load it as a seeder (DECISIONS.md #380).
 */
test.group('seeders > owner', (group) => {
  group.each.setup(async () => {
    const teardown = await resetDatabase()
    const previous = {
      SEED_OWNER_EMAIL: env.get('SEED_OWNER_EMAIL') ?? '',
      SEED_OWNER_PASSWORD: env.get('SEED_OWNER_PASSWORD') ?? '',
    } satisfies Record<OwnerKey, string>

    return async () => {
      env.set('SEED_OWNER_EMAIL', previous.SEED_OWNER_EMAIL)
      env.set('SEED_OWNER_PASSWORD', previous.SEED_OWNER_PASSWORD)
      await teardown()
    }
  })

  async function seed(keys: Record<OwnerKey, string>): Promise<void> {
    env.set('SEED_OWNER_EMAIL', keys.SEED_OWNER_EMAIL)
    env.set('SEED_OWNER_PASSWORD', keys.SEED_OWNER_PASSWORD)
    await testUtils.db().seed()
  }

  test('without the password, or without the e-mail, the seed is skipped without throwing', async ({
    assert,
  }) => {
    await seed({ SEED_OWNER_EMAIL: EMAIL, SEED_OWNER_PASSWORD: '' })
    await seed({ SEED_OWNER_EMAIL: '', SEED_OWNER_PASSWORD: PASSWORD })

    assert.isNull(await User.findBy('email', EMAIL))
  })

  test('with both keys, the owner is created active, as the platform owner', async ({
    assert,
  }) => {
    await seed({ SEED_OWNER_EMAIL: EMAIL, SEED_OWNER_PASSWORD: PASSWORD })

    const owner = await User.findByOrFail('email', EMAIL)
    assert.equal(owner.platformRole, PLATFORM_ROLE.OWNER)
    assert.equal(owner.status, ACTIVE_STATUS.ACTIVE)
    assert.isTrue(await hash.verify(owner.password, PASSWORD))
  })

  test('a second run creates no second owner and keeps the password changed in the panel', async ({
    assert,
  }) => {
    await seed({ SEED_OWNER_EMAIL: EMAIL, SEED_OWNER_PASSWORD: PASSWORD })
    const owner = await User.findByOrFail('email', EMAIL)
    owner.password = 'Changed-in-the-panel-1!'
    await owner.save()

    await seed({ SEED_OWNER_EMAIL: EMAIL, SEED_OWNER_PASSWORD: PASSWORD })

    const stored = await User.query().where('email', EMAIL)
    assert.lengthOf(stored, 1)
    const [again] = stored
    assert.isTrue(
      await hash.verify(again?.password ?? '', 'Changed-in-the-panel-1!'),
    )
    assert.isFalse(await hash.verify(again?.password ?? '', PASSWORD))
  })

  test('the owner seed does not restrict the environment, production included', ({
    assert,
  }) => {
    assert.isUndefined(OwnerSeeder.environment)
  })
})
