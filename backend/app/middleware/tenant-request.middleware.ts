import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import { TenantScope } from '#core/tenant-scope'

/**
 * Marks every request in the tenant context (DECISIONS.md #1013), as the first server middleware
 * (`start/kernel.ts`): the rest of the request, router middleware, controller and exception path
 * included, runs inside the mark. It is the tenant context's own mark and not the `HttpContext`, so
 * code that leaves the framework's context from inside the request (`HttpContext.runOutsideContext`,
 * an `AsyncLocalStorage.snapshot` taken there) is still known as work a request started:
 * `TenantScope.system` throws there, and `TenantScope.of` does not leave the session's tenant. A
 * snapshot or `AsyncResource` made before the request (module top) is not: `pattern:check` refuses it
 * (`backend.md` §4.14)
 * (_doc-lib/adonisjs.md#guides/basics/middleware, https://docs.adonisjs.com/guides/basics/middleware:
 * "so it runs for every request", server middleware before router middleware).
 */
export default class TenantRequestMiddleware {
  async handle(_ctx: HttpContext, next: NextFn) {
    await TenantScope.markRequest(async () => {
      await next()
    })
  }
}
