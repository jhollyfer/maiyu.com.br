import { defineConfig } from '@adonisjs/core/http'
import app from '@adonisjs/core/services/app'

import { TrustedProxies } from '#core/trusted-proxies'
import env from '#start/env'

/**
 * The app URL can be used in various places where you want to create absolute
 * URLs to your application. For example, when sending emails, images should
 * use absolute URLs.
 */
export const serverUrl = env.get('APP_SERVER_URL')

/**
 * The configuration settings used by the HTTP server
 */
export const http = defineConfig({
  /**
   * Generate a unique request id for each incoming request.
   * Useful to correlate logs and debug a request flow.
   * Adonis takes any `X-Request-Id` as it came; `RequestId` (`app/core/request-id.ts`,
   * wired in `bin/server.ts`) drops the one that is not from a proxy of `trustProxy` or
   * does not have the fixed shape, so this generates it instead.
   */
  generateRequestId: true,

  /**
   * The proxies whose word about the client IP counts (`TRUSTED_PROXIES`).
   * Absent falls back to Adonis' `loopback`. Without the production proxy here,
   * `request.ip()` is its IP and the per-IP limit becomes global
   * (_standards/backend.md §4.10; _doc-lib/adonisjs.md#guides/basics/request,
   * https://docs.adonisjs.com/guides/basics/request).
   */
  trustProxy: TrustedProxies.compile(env.get('TRUSTED_PROXIES')),

  /**
   * ETag on every response with a body (`response.send`/`json`/`download`), and
   * `304` with no body when `If-None-Match` matches, on GET/HEAD only: the public
   * reads (storefront, catalog) stop resending what did not change. Off by default
   * in the server (`HttpConfig.etag`, `@adonisjs/http-server`
   * `types/response.d.ts`; the response page documents the per-call `generateEtag`
   * and the ETag of `download()`: _doc-lib/adonisjs.md#guides/basics/response,
   * https://docs.adonisjs.com/guides/basics/response). Harmless with
   * `private-cache.middleware.ts`: `no-store` keeps the browser and proxies from
   * storing, so no one sends `If-None-Match` for a session response. A stream
   * (`response.stream`) gets no ETag; the file of `download()` gets a weak one
   * from `stat`, with no hashing of the body.
   */
  etag: true,

  /**
   * Allow HTTP method spoofing via the "_method" form/query parameter.
   * This lets HTML forms target PUT/PATCH/DELETE routes while still
   * submitting with POST.
   */
  allowMethodSpoofing: false,

  /**
   * Above the idle time of the proxy in front: the proxy closes the idle
   * connection, not the API in the middle of a request the proxy reused (the
   * symptom is a sporadic 502). Node's default is 5 s; the deployment page gives
   * 55000 against the 50 s of Nginx (_standards/backend.md §5.6 item 7;
   * _doc-lib/adonisjs.md#deployment, https://docs.adonisjs.com/deployment).
   */
  keepAliveTimeout: 55_000,

  /**
   * On: the use case logs through `HttpContext.getOrFail().logger`, the request
   * logger that carries the request id (`DECISIONS.md` #314), and `getOrFail`
   * throws without async local storage
   * (_doc-lib/adonisjs.md#guides/basics/http-context). The request language still
   * reaches the use case by `I18n` injection (`providers/i18n.provider.ts`).
   */
  useAsyncLocalStorage: true,

  /**
   * Redirect configuration controls the behavior of
   * response.redirect().back() and query string forwarding.
   */
  redirect: {
    /**
     * When enabled, all redirects automatically carry over the current
     * request's query string parameters to the redirect destination.
     * Use withQs(false) to opt out for a specific redirect.
     */
    forwardQueryString: true,
  },

  /**
   * Manage cookies configuration. The settings for the session id cookie are
   * defined inside the "config/session.ts" file.
   */
  cookie: {
    /**
     * Restrict the cookie to a specific domain.
     * Keep empty to use the current host.
     */
    domain: '',

    /**
     * Restrict the cookie to a URL path. '/' means all routes.
     */
    path: '/',

    /**
     * Default lifetime for cookies managed by the HTTP layer.
     */
    maxAge: '2h',

    /**
     * Prevent JavaScript access to the cookie in the browser.
     */
    httpOnly: true,

    /**
     * Send cookies only over HTTPS in production.
     */
    secure: app.inProduction,

    /**
     * Cross-site policy for cookie sending.
     */
    sameSite: 'lax',
  },
})
