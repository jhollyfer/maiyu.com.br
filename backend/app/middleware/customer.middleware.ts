import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

import { TenantScope } from '#core/tenant-scope'
import HTTPException from '#exceptions/http.exception'

/**
 * The buyer's side of a product with no tenant in the URL (DECISIONS.md #397, #797, #846): a
 * storefront that is one global catalog, where the cart and the orders are the account's own
 * whatever store they come from. Runs after `middleware.auth()` and lets in **any authenticated
 * account**: whoever sells also buys, so a store's owner or attendant, the platform's staff and an
 * account with no membership all reach it, the same rule the frontend applies to the customer area
 * (`AreaRule.customer`, `frontend.md` §3.4). The anonymous visitor never gets here (`auth` answers
 * 401 first; with no actor this middleware answers it too).
 *
 * What changes is the scope, and it is always the account itself: the middleware replaces the
 * session's scope with the customer one (`TenantScope.ofCustomer(actor.id, null)`), so a member
 * does not read, through this route, the store's rows or its customers' orders, only the rows it
 * owns in `customer_id` (`CustomerScoped`). It names no tenant, so `customerTarget()` stays `null`:
 * the use case that writes for a store names that store from the data it already validated, never
 * from the request's scope.
 */
export default class CustomerMiddleware {
  async handle(context: HttpContext, next: NextFn) {
    const actor = context.actor
    if (!actor) {
      throw HTTPException.Unauthorized(context.i18n.t('errors.unauthorized'))
    }

    context.tenantScope = TenantScope.ofCustomer(actor.id, null)

    await next()
  }
}
