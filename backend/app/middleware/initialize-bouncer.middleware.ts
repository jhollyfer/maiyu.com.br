import { Bouncer } from '@adonisjs/bouncer'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import type { Actor } from '@maiyu/shared'

import * as abilities from '#abilities/main'
import { policies } from '#generated/policies'

/**
 * Builds the `ctx.bouncer` the controllers use to check policies
 * (_standards/backend.md §4.6). No Edge in this project, so no view helpers.
 */
export default class InitializeBouncerMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    /**
     * One instance per request, initialized with the `actor` that
     * `auth.middleware.ts` validates - read at check time, and not here, because
     * this middleware runs before auth. It is Bouncer's composition root - the
     * only `new Bouncer` in the project (_standards/backend.md §2.1).
     *
     * `null`, and not `undefined`, when no actor was built (a guest on a `silentAuth()` route):
     * Bouncer only treats `null` as the guest it denies by default; `undefined` reached the
     * policy as the actor and broke on its first field, a 500 where the answer is a denial
     * (_doc-lib/adonisjs.md#guides/auth/authorization,
     * https://docs.adonisjs.com/guides/auth/authorization, "Handling guest users", DECISIONS.md #882).
     */
    ctx.bouncer = new Bouncer(
      () => this.actorOf(ctx),
      abilities,
      policies,
    ).setContainerResolver(ctx.containerResolver)

    await next()
  }

  /** The actor `auth()` built, or `null` before it (or on a route without it). */
  private actorOf(ctx: HttpContext): Actor | null {
    if ('actor' in ctx) return ctx.actor

    return null
  }
}

declare module '@adonisjs/core/http' {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions -- module augmentation: TypeScript only merges an `interface`
  export interface HttpContext {
    bouncer: Bouncer<Actor, typeof abilities, typeof policies>
  }
}
