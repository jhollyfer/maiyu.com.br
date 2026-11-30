import { Bouncer } from '@adonisjs/bouncer'
import { HttpContextFactory } from '@adonisjs/core/factories/http'
import { test } from '@japa/runner'

import { PLATFORM_ROLE, type Actor } from '@maiyu/shared'

import InitializeBouncerMiddleware from '#middleware/initialize-bouncer.middleware'

const ACTOR: Actor = {
  id: 'actor-1',
  email: 'actor@mail.com',
  phone: null,
  platformRole: PLATFORM_ROLE.USER,
  tenant: null,
  avatarId: null,
}

/** Allows only the account `actor-1`: enough to see which actor the request's Bouncer read. */
const isActorOne = Bouncer.ability((actor: Actor) => actor.id === ACTOR.id)

/**
 * The request's Bouncer reads `ctx.actor` lazily: this middleware is global and runs before
 * `middleware.auth()`, which is what builds the actor. Read at construction, every check would see
 * `undefined` (from adacaibs `initialize-bouncer.middleware.e2e.spec.ts`;
 * _doc-lib/adonisjs.md#guides/auth/authorization, https://docs.adonisjs.com/guides/auth/authorization).
 */
test.group('initialize-bouncer middleware', () => {
  test('ctx.bouncer is a Bouncer and next runs', async ({ assert }) => {
    const ctx = new HttpContextFactory().create()
    let reached = false

    await new InitializeBouncerMiddleware().handle(ctx, () => {
      reached = true
    })

    assert.isTrue(reached)
    assert.instanceOf(ctx.bouncer, Bouncer)
  })

  test('without an actor the check is a guest: denied, without running the ability', async ({
    assert,
  }) => {
    const ctx = new HttpContextFactory().create()
    await new InitializeBouncerMiddleware().handle(ctx, async () => {})

    assert.isFalse(await ctx.bouncer.allows(isActorOne))
  })

  test('the actor set after it runs is the one the check decides on', async ({
    assert,
  }) => {
    const mine = new HttpContextFactory().create()
    const theirs = new HttpContextFactory().create()
    const middleware = new InitializeBouncerMiddleware()
    await middleware.handle(mine, async () => {})
    await middleware.handle(theirs, async () => {})

    mine.actor = ACTOR
    theirs.actor = { ...ACTOR, id: 'actor-2' }

    assert.isTrue(await mine.bouncer.allows(isActorOne))
    assert.isFalse(await theirs.bouncer.allows(isActorOne))
  })
})
