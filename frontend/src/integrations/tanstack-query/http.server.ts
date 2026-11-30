/**
 * The parts of `request` that only exist on the SSR server.
 *
 * With SSR, the first navigation is rendered by Nitro, and it is Nitro - not the
 * browser - that talks to AdonisJS. `fetch`'s `credentials: 'include'` does not
 * help there: the browser holds the cookie, and it stayed one layer above. Without
 * the forwarding done here, every `beforeLoad` rendered on the server would see 401.
 *
 * This module imports `@tanstack/react-start/server` and therefore can never
 * enter the browser bundle. Whoever consumes it is the `.server()` of a
 * `createIsomorphicFn` in `http.ts`, and the Start plugin strips both the call and
 * this import from the client build.
 */

import { AsyncLocalStorage } from 'node:async_hooks'

import {
  appendResponseHeader,
  getRequestHeader,
} from '@tanstack/react-start/server'

/**
 * What needs to hold per request, and not per process.
 *
 * Token renewal and the resulting cookie live here because the backend
 * **rotates**: `refresh.use-case.ts` deletes the old refresh token when
 * issuing the new one. A renewal promise kept at module level would be
 * shared by every visitor the SSR server serves at the same time,
 * and the second request to reuse it would end up holding a cookie that
 * the backend already invalidated.
 *
 * It is the same rule that makes the `QueryClient` be born per request in
 * `query-context.ts` - on the server, module scope is everyone's scope.
 *
 * The CSP nonce lives here for the same reason: `src/server.ts` writes it in the
 * response header and `getRouter` puts it in `ssr.nonce`
 * (`createIsomorphicFn().server(() => requestScope()?.nonce)`), two places that
 * only meet through the request. A module variable would hand one visitor's
 * nonce to another and void the policy. Its reach in the CSP is named in
 * `lib/security-headers.ts`.
 */
export type RequestScope = {
  renewal: Promise<string | undefined> | null
  /** The latest Cookie header after an API refresh within this document. */
  renewedCookie?: string
  /** This response's nonce; `undefined` in `vite dev` (`src/server.ts`). */
  readonly nonce: string | undefined
}

const storage = new AsyncLocalStorage<RequestScope>()

/**
 * Runs `fn` inside the scope of the request. `src/server.ts` opens it with the
 * nonce, around everything Start does; the request middleware of `src/start.ts`
 * calls this again for every SSR, server route and server function, and **joins**
 * the scope already open instead of shadowing it, or the router would see a scope
 * without the nonce. One request, one scope, one renewal.
 */
export function runInRequestScope<T>(fn: () => T, nonce?: string): T {
  if (storage.getStore()) return fn()

  return storage.run({ renewal: null, nonce }, fn)
}

/**
 * The scope of the request in progress, or `undefined` outside one - test, script,
 * any code that runs without the middleware having opened the scope.
 */
export function requestScope(): RequestScope | undefined {
  return storage.getStore()
}

/**
 * The `Cookie` header the browser sent to Nitro, to be forwarded verbatim
 * to AdonisJS.
 *
 * Verbatim is a requirement, not a preference: AdonisJS's `response.cookie()` signs
 * the value (`s:<base64>.<hmac>` verified with the `APP_KEY`), so reading, reassembling
 * or reinterpreting any part of it invalidates the signature.
 */
export function inboundCookie(): string | undefined {
  const renewedCookie = requestScope()?.renewedCookie
  if (renewedCookie !== undefined) return renewedCookie

  try {
    return getRequestHeader('cookie')
  } catch {
    // Outside a request cycle - test, script - there is no cookie to forward.
    return undefined
  }
}

/** The three names match the local and secure prefixes in backend/config/session-token.ts. */
export function hasRefreshCookie(cookie: string | undefined): boolean {
  return /(?:^|;)\s*(?:__Host-|__Secure-)?refresh-token=[^;\s]+/.test(
    cookie ?? '',
  )
}

/**
 * Copies the `Set-Cookie`s that AdonisJS returned into the response Nitro will
 * send to the browser, and returns the already updated `Cookie` header.
 *
 * The return value is what makes the replay after a refresh use the new cookie. The
 * backend deletes the old refresh token on rotation (`refresh.use-case.ts`),
 * so repeating the request with the incoming cookie would spend a token that
 * just ceased to exist, and would take down the freshly created session.
 */
export function applySetCookie(
  cookie: string | undefined,
  response: Response,
): string | undefined {
  const values = response.headers.getSetCookie()

  if (!values.length) return cookie

  try {
    // Start's primitive for forwarding raw `Set-Cookie` from another server:
    // it appends without replacing what is already in the response.
    appendResponseHeader('set-cookie', values)
  } catch {
    // same as `inboundCookie`: without a request in progress, there is nowhere to write.
  }

  const renewedCookie = mergeCookieHeader(cookie, values)
  const scope = requestScope()
  if (scope) scope.renewedCookie = renewedCookie

  return renewedCookie
}

/**
 * Applies to a `Cookie` header the `name=value` pairs of a list of
 * `Set-Cookie`: replaces what already exists, appends what does not.
 *
 * Exported for testing - it is the only logic in this file that is not a direct
 * call to Start.
 */
export function mergeCookieHeader(
  cookie: string | undefined,
  setCookies: ReadonlyArray<string>,
): string {
  const pairs = new Map<string, string>()

  for (const entry of cookie?.split(';') ?? []) {
    const separator = entry.indexOf('=')
    if (separator < 0) continue
    pairs.set(entry.slice(0, separator).trim(), entry.slice(separator + 1))
  }

  for (const value of setCookies) {
    // The pair comes before the first `;`. The rest are attributes (`Path`,
    // `HttpOnly`, `Max-Age`) that do not exist in the `Cookie` header.
    const [pair = '', ...attributes] = value.split(';')
    const separator = pair.indexOf('=')
    if (separator < 0) continue
    const name = pair.slice(0, separator).trim()

    // An expired `Set-Cookie` is the API deleting the cookie (sign-out, refused refresh). The
    // browser drops it; merging it as `name=` made the replay of this document still send it,
    // empty (lowcodejs, `DECISIONS.md` #896).
    if (isExpiredSetCookie(attributes)) {
      pairs.delete(name)
      continue
    }

    pairs.set(name, pair.slice(separator + 1))
  }

  return Array.from(pairs, ([name, value]) => `${name}=${value}`).join('; ')
}

/**
 * Zero or negative `Max-Age`, or `Expires` in the past: the cookie was deleted (RFC 6265,
 * https://www.rfc-editor.org/rfc/rfc6265#section-5.2.2 and 5.2.1). `Max-Age` wins over
 * `Expires` when both come together (section 5.3, step 3).
 */
function isExpiredSetCookie(attributes: ReadonlyArray<string>): boolean {
  let expires: string | null = null

  for (const attribute of attributes) {
    const separator = attribute.indexOf('=')
    if (separator < 0) continue
    const key = attribute.slice(0, separator).trim().toLowerCase()
    const value = attribute.slice(separator + 1).trim()
    if (key === 'max-age') return Number(value) <= 0
    if (key === 'expires') expires = value
  }

  if (expires === null) return false
  const time = Date.parse(expires)

  return !Number.isNaN(time) && time <= Date.now()
}
