export type CorsProject = {
  /**
   * Request headers the CORS preflight allows beyond the kit's (`content-type`, `accept`,
   * `x-request-id`, and `idempotency-key` with the idempotency block): `authorization` for a store
   * that sends a bearer credential, a header a client of the product reads. Lowercase.
   */
  readonly headers: ReadonlyArray<string>
  /**
   * The route names (`.as('webhooks.whatsapp.receive')`) a server-to-server caller writes to with
   * its own signature, checked in the use case (an HMAC of the raw body). The origin barrier lets a
   * write to one of them through only when the request carries no browser trace: no `Origin`, no
   * `Sec-Fetch-Site`, no cookie and no `Authorization`. Any of them present, the barrier applies as
   * on every other route.
   */
  readonly signedRoutes: ReadonlyArray<string>
}

/**
 * What the product adds to the CORS policy and to the origin barrier (`_standards/backend.md`
 * §4.10). It is the project's file (KIT.md §3.4): the sync creates this skeleton when it is missing
 * and never overwrites it. Values, not ENV: they are neither secrets nor different between
 * environments. Read by `config/cors.ts` and by `OriginConfig`, never mutated at runtime (a
 * `app.config.set('cors', ...)` from a preload races the middleware that already read the config).
 *
 * Example: `headers: ['authorization']`, `signedRoutes: ['webhooks.whatsapp.receive']`.
 */
export const CORS_PROJECT: CorsProject = {
  headers: [],
  signedRoutes: [],
}
